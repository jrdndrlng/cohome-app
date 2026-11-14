import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceKey) {
    return new Response('Server configuration missing', { status: 500 });
  }

  if (req.headers.get('Authorization') !== `Bearer ${serviceKey}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { data: jobs, error: claimError } = await admin.rpc(
      'claim_household_push_jobs',
      { p_limit: 100 },
    );

    if (claimError) throw claimError;

    if (!jobs?.length) {
      return Response.json({ processed: 0 }, { headers: corsHeaders });
    }

    const userIds = [...new Set(jobs.map((job: any) => job.user_id))];
    const householdIds = [...new Set(jobs.map((job: any) => job.household_id))];
    const notificationIds = [...new Set(jobs.map((job: any) => job.notification_id))];

    const [noticeResult, tokenResult, memberResult, preferenceResult] =
      await Promise.all([
        admin.from('household_notifications')
          .select('id, category, title, body, read_at')
          .in('id', notificationIds),
        admin.from('household_push_tokens')
          .select('user_id, expo_push_token')
          .in('user_id', userIds),
        admin.from('household_members')
          .select('user_id, household_id')
          .in('user_id', userIds)
          .in('household_id', householdIds)
          .eq('status', 'active'),
        admin.from('household_notification_preferences')
          .select('user_id, household_id, chores, bills, maintenance, inventory, announcements')
          .in('user_id', userIds)
          .in('household_id', householdIds),
      ]);

    if (noticeResult.error) throw noticeResult.error;
    if (tokenResult.error) throw tokenResult.error;
    if (memberResult.error) throw memberResult.error;
    if (preferenceResult.error) throw preferenceResult.error;

    const notices = new Map(
      (noticeResult.data ?? []).map((notice: any) => [notice.id, notice]),
    );

    const activeMembers = new Set(
      (memberResult.data ?? []).map(
        (member: any) => `${member.household_id}:${member.user_id}`,
      ),
    );

    const preferences = new Map(
      (preferenceResult.data ?? []).map(
        (preference: any) => [
          `${preference.household_id}:${preference.user_id}`,
          preference,
        ],
      ),
    );

    const tokensByUser = new Map<string, string[]>();
    for (const token of tokenResult.data ?? []) {
      const current = tokensByUser.get(token.user_id) ?? [];
      current.push(token.expo_push_token);
      tokensByUser.set(token.user_id, current);
    }

    const skipped = async (job: any) => {
      const { error } = await admin
        .from('household_push_queue')
        .update({
          status: 'skipped',
          processed_at: new Date().toISOString(),
          locked_at: null,
        })
        .eq('id', job.id);
      if (error) console.error('Could not mark push job skipped:', error);
    };

    const pendingByJob = new Map<string, {
      job: any;
      messages: any[];
      successful: boolean;
      errors: string[];
      staleTokens: string[];
    }>();

    for (const job of jobs) {
      const notice: any = notices.get(job.notification_id);
      const key = `${job.household_id}:${job.user_id}`;
      const preference: any = preferences.get(key);
      const categoryEnabled =
        preference?.[notice?.category] ?? true;

      if (
        !notice ||
        notice.read_at ||
        !activeMembers.has(key) ||
        !categoryEnabled
      ) {
        await skipped(job);
        continue;
      }

      const tokens = tokensByUser.get(job.user_id) ?? [];
      if (!tokens.length) {
        await skipped(job);
        continue;
      }

      pendingByJob.set(job.id, {
        job,
        messages: tokens.map((token) => ({
          to: token,
          title: notice.title,
          body: notice.body,
          sound: 'default',
          priority: 'high',
          channelId: 'default',
          data: {
            notificationId: notice.id,
            householdId: job.household_id,
            category: notice.category,
          },
        })),
        successful: false,
        errors: [],
        staleTokens: [],
      });
    }

    const outgoing: Array<{ jobId: string; token: string; message: any }> = [];

    for (const [jobId, item] of pendingByJob) {
      for (const message of item.messages) {
        outgoing.push({ jobId, token: message.to, message });
      }
    }

    for (let start = 0; start < outgoing.length; start += 100) {
      const batch = outgoing.slice(start, start + 100);

      try {
        const response = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Accept-Encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(batch.map((item) => item.message)),
        });

        if (!response.ok) {
          throw new Error(`Expo Push API returned HTTP ${response.status}`);
        }

        const result = await response.json();
        const tickets = result.data ?? [];

        for (let index = 0; index < batch.length; index++) {
          const item = batch[index];
          const ticket = tickets[index];
          const job = pendingByJob.get(item.jobId);
          if (!job) continue;

          if (ticket?.status === 'ok') {
            job.successful = true;
          } else {
            const reason =
              ticket?.message ?? 'Expo did not accept this notification';
            job.errors.push(reason);

            if (ticket?.details?.error === 'DeviceNotRegistered') {
              job.staleTokens.push(item.token);
            }
          }
        }
      } catch (error) {
        const reason = String(error);
        for (const item of batch) {
          pendingByJob.get(item.jobId)?.errors.push(reason);
        }
      }
    }

    let processed = 0;

    for (const [jobId, item] of pendingByJob) {
      for (const staleToken of item.staleTokens) {
        await admin.from('household_push_tokens')
          .delete()
          .eq('expo_push_token', staleToken);
      }

      const now = new Date();

      if (item.successful) {
        await admin.from('household_push_queue')
          .update({
            status: 'sent',
            processed_at: now.toISOString(),
            locked_at: null,
            last_error: null,
          })
          .eq('id', jobId);
      } else {
        const exhausted = item.job.attempts >= 5;
        const retryAt = new Date(
          now.getTime() + Math.min(60, 2 ** item.job.attempts) * 60_000,
        );

        await admin.from('household_push_queue')
          .update({
            status: exhausted ? 'failed' : 'pending',
            next_attempt_at: retryAt.toISOString(),
            locked_at: null,
            last_error: item.errors.join('; ').slice(0, 1000),
          })
          .eq('id', jobId);
      }

      processed++;
    }

    return Response.json(
      { processed, queued: outgoing.length },
      { headers: corsHeaders },
    );
  } catch (error) {
    console.error('Push worker failed:', error);
    return Response.json(
      { error: String(error) },
      { status: 500, headers: corsHeaders },
    );
  }
});
