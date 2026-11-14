import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';

type Chore = {
  id: string;
  title: string;
  status: 'pending' | 'completed';
  requires_photo_proof?: boolean;
  requires_approval?: boolean;
  review_status?: 'not_required' | 'pending_review' | 'approved' | 'changes_requested';
  submitted_at?: string | null;
  review_note?: string | null;
};

type Comment = {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
};

type Photo = {
  id: string;
  uploaded_by: string;
  storage_path: string;
  caption: string | null;
  created_at: string;
  signedUrl?: string;
};

type Props = {
  chore: Chore;
  householdId: string;
  userId: string;
  canReview: boolean;
  onChanged: () => void | Promise<void>;
};

const blue = '#2563EB';
const ink = '#172B4D';
const muted = '#64748B';

export default function ChoreProofPanel({
  chore,
  householdId,
  userId,
  canReview,
  onChanged,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [draft, setDraft] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingComment, setSavingComment] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [localMessage, setLocalMessage] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setLocalMessage('');

    const [commentResult, photoResult] = await Promise.all([
      supabase
        .from('household_chore_comments')
        .select('id, user_id, body, created_at')
        .eq('chore_id', chore.id)
        .order('created_at', { ascending: true }),
      supabase
        .from('household_chore_photos')
        .select('id, uploaded_by, storage_path, caption, created_at')
        .eq('chore_id', chore.id)
        .order('created_at', { ascending: true }),
    ]);

    if (commentResult.error || photoResult.error) {
      setLocalMessage(
        commentResult.error?.message ||
        photoResult.error?.message ||
        'Could not load chore details.'
      );
      setLoading(false);
      return;
    }

    const photoRows = (photoResult.data ?? []) as Photo[];
    const withUrls = await Promise.all(
      photoRows.map(async (photo) => {
        const { data } = await supabase.storage
          .from('chore-proof')
          .createSignedUrl(photo.storage_path, 60 * 60);

        return { ...photo, signedUrl: data?.signedUrl };
      })
    );

    setComments((commentResult.data ?? []) as Comment[]);
    setPhotos(withUrls);
    setLoading(false);
  }, [chore.id]);

  useEffect(() => {
    if (expanded) void loadDetails();
  }, [expanded, loadDetails]);

  async function addComment() {
    const body = draft.trim();
    if (!body) return;

    setSavingComment(true);
    setLocalMessage('');

    const { error } = await supabase
      .from('household_chore_comments')
      .insert({
        household_id: householdId,
        chore_id: chore.id,
        user_id: userId,
        body,
      });

    if (error) {
      setLocalMessage(error.message);
    } else {
      setDraft('');
      await loadDetails();
    }

    setSavingComment(false);
  }

  async function addPhotos() {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      setLocalMessage(
        'Allow photo-library access to attach chore evidence.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 5,
      quality: 0.75,
    });

    if (result.canceled || !result.assets?.length) return;

    setUploading(true);
    setLocalMessage('');

    for (const asset of result.assets) {
      try {
        const response = await fetch(asset.uri);
        const body = await response.arrayBuffer();

        const extension = (
          asset.fileName?.split('.').pop() ||
          asset.mimeType?.split('/').pop() ||
          'jpg'
        )
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '') || 'jpg';

        const path =
          `${householdId}/${chore.id}/${Date.now()}-` +
          `${Math.random().toString(36).slice(2)}.${extension}`;

        const contentType = asset.mimeType || 'image/jpeg';

        const { error: uploadError } = await supabase.storage
          .from('chore-proof')
          .upload(path, body, {
            contentType,
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const { error: rowError } = await supabase
          .from('household_chore_photos')
          .insert({
            household_id: householdId,
            chore_id: chore.id,
            uploaded_by: userId,
            storage_path: path,
          });

        if (rowError) {
          await supabase.storage.from('chore-proof').remove([path]);
          throw rowError;
        }
      } catch (error: any) {
        setLocalMessage(
          error?.message || 'A photo could not be uploaded.'
        );
        break;
      }
    }

    await loadDetails();
    setUploading(false);
  }

  async function submitForCompletion() {
    setReviewing(true);
    setLocalMessage('');

    const { error } = await supabase.rpc(
      'submit_household_chore_for_review',
      { p_chore_id: chore.id }
    );

    if (error) {
      setLocalMessage(error.message);
    } else {
      setLocalMessage(
        chore.requires_approval
          ? 'Submitted for household review.'
          : 'Chore marked complete.'
      );
      await onChanged();
      await loadDetails();
    }

    setReviewing(false);
  }

  async function decideReview(approved: boolean) {
    setReviewing(true);
    setLocalMessage('');

    const { error } = await supabase.rpc(
      approved
        ? 'approve_household_chore'
        : 'request_household_chore_changes',
      {
        p_chore_id: chore.id,
        p_note: reviewNote.trim() || null,
      }
    );

    if (error) {
      setLocalMessage(error.message);
    } else {
      setReviewNote('');
      setLocalMessage(
        approved
          ? 'Chore approved.'
          : 'Changes requested. The chore has been reopened.'
      );
      await onChanged();
      await loadDetails();
    }

    setReviewing(false);
  }

  const reviewStatus = chore.review_status || 'not_required';

  const statusLabel =
    reviewStatus === 'pending_review'
      ? 'AWAITING REVIEW'
      : reviewStatus === 'approved'
        ? 'APPROVED'
        : reviewStatus === 'changes_requested'
          ? 'CHANGES REQUESTED'
          : 'DISCUSSION & EVIDENCE';

  return (
    <View
      style={{
        marginTop: 10,
        borderTopWidth: 1,
        borderTopColor: '#E2E8F0',
        paddingTop: 10,
      }}
    >
      <Pressable
        onPress={() => setExpanded((value) => !value)}
        accessibilityRole="button"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: 5,
        }}
      >
        <Text style={{ color: blue, fontSize: 12, fontWeight: '800' }}>
          {expanded
            ? 'Hide discussion & evidence'
            : 'Discussion & photo evidence'}
        </Text>
        <Text style={{ color: muted, fontSize: 12 }}>
          {expanded ? '−' : '+'}
        </Text>
      </Pressable>

      {expanded ? (
        <View style={{ gap: 12, paddingTop: 8 }}>
          <View
            style={{
              backgroundColor: '#F3F8FF',
              borderRadius: 10,
              padding: 10,
            }}
          >
            <Text style={{ color: ink, fontSize: 11, fontWeight: '800' }}>
              {statusLabel}
            </Text>

            {chore.review_note ? (
              <Text style={{ color: muted, fontSize: 12, marginTop: 5 }}>
                Reviewer note: {chore.review_note}
              </Text>
            ) : null}

            <Text style={{ color: muted, fontSize: 11, marginTop: 4 }}>
              {chore.requires_photo_proof
                ? 'Photo proof required'
                : 'Photo proof optional'}
              {' · '}
              {chore.requires_approval
                ? 'Household approval required'
                : 'No approval required'}
            </Text>
          </View>

          {loading ? (
            <ActivityIndicator color={blue} />
          ) : (
            <>
              <View style={{ gap: 8 }}>
                <Text style={{ color: ink, fontSize: 13, fontWeight: '800' }}>
                  Photos
                </Text>

                {photos.length === 0 ? (
                  <Text style={{ color: muted, fontSize: 12 }}>
                    No photos attached yet.
                  </Text>
                ) : (
                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    {photos.map((photo) =>
                      photo.signedUrl ? (
                        <Image
                          key={photo.id}
                          source={{ uri: photo.signedUrl }}
                          style={{
                            width: 92,
                            height: 92,
                            borderRadius: 10,
                            backgroundColor: '#E2E8F0',
                          }}
                        />
                      ) : null
                    )}
                  </View>
                )}

                {chore.status !== 'completed' ? (
                  <Pressable
                    onPress={() => void addPhotos()}
                    disabled={uploading}
                    style={{
                      alignSelf: 'flex-start',
                      backgroundColor: '#DBEAFE',
                      paddingHorizontal: 12,
                      paddingVertical: 9,
                      borderRadius: 9,
                    }}
                  >
                    <Text
                      style={{
                        color: '#1D4ED8',
                        fontSize: 12,
                        fontWeight: '800',
                      }}
                    >
                      {uploading
                        ? 'Uploading photos…'
                        : '+ Add photos (up to 5 at a time)'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {chore.status !== 'completed' &&
              reviewStatus !== 'pending_review' &&
              (Boolean(chore.requires_photo_proof) ||
                Boolean(chore.requires_approval)) ? (
                <Pressable
                  onPress={() => void submitForCompletion()}
                  disabled={
                    reviewing ||
                    uploading ||
                    (Boolean(chore.requires_photo_proof) && photos.length === 0)
                  }
                  style={{
                    alignSelf: 'flex-start',
                    backgroundColor: blue,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 9,
                    opacity:
                      reviewing ||
                      uploading ||
                      (Boolean(chore.requires_photo_proof) &&
                        photos.length === 0)
                        ? 0.5
                        : 1,
                  }}
                >
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontSize: 12,
                      fontWeight: '800',
                    }}
                  >
                    {reviewing
                      ? 'Submitting…'
                      : chore.requires_approval
                        ? 'Submit for review'
                        : 'Mark complete'}
                  </Text>
                </Pressable>
              ) : null}

              {reviewStatus === 'pending_review' && canReview ? (
                <View
                  style={{
                    gap: 8,
                    backgroundColor: '#F8FAFC',
                    padding: 10,
                    borderRadius: 10,
                  }}
                >
                  <Text
                    style={{ color: ink, fontSize: 13, fontWeight: '800' }}
                  >
                    Review this chore
                  </Text>

                  <TextInput
                    value={reviewNote}
                    onChangeText={setReviewNote}
                    placeholder="Optional feedback for the assignee"
                    placeholderTextColor="#94A3B8"
                    multiline
                    style={{
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                      borderRadius: 9,
                      padding: 10,
                      minHeight: 64,
                      color: ink,
                      textAlignVertical: 'top',
                    }}
                  />

                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <Pressable
                      onPress={() => void decideReview(true)}
                      disabled={reviewing}
                      style={{
                        backgroundColor: '#15803D',
                        borderRadius: 9,
                        paddingHorizontal: 12,
                        paddingVertical: 9,
                      }}
                    >
                      <Text
                        style={{
                          color: '#FFFFFF',
                          fontSize: 12,
                          fontWeight: '800',
                        }}
                      >
                        Approve
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => void decideReview(false)}
                      disabled={reviewing}
                      style={{
                        backgroundColor: '#FEF3C7',
                        borderRadius: 9,
                        paddingHorizontal: 12,
                        paddingVertical: 9,
                      }}
                    >
                      <Text
                        style={{
                          color: '#92400E',
                          fontSize: 12,
                          fontWeight: '800',
                        }}
                      >
                        Request changes
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              <View style={{ gap: 8 }}>
                <Text style={{ color: ink, fontSize: 13, fontWeight: '800' }}>
                  Chore discussion
                </Text>

                {comments.length === 0 ? (
                  <Text style={{ color: muted, fontSize: 12 }}>
                    No comments yet. Start the conversation.
                  </Text>
                ) : (
                  comments.map((comment) => (
                    <View
                      key={comment.id}
                      style={{
                        backgroundColor: '#F8FAFC',
                        borderRadius: 9,
                        padding: 10,
                      }}
                    >
                      <Text
                        style={{
                          color: muted,
                          fontSize: 10,
                          fontWeight: '700',
                        }}
                      >
                        {comment.user_id === userId
                          ? 'You'
                          : `Household member · ${comment.user_id.slice(0, 8)}`}
                        {' · '}
                        {new Date(comment.created_at).toLocaleString()}
                      </Text>

                      <Text style={{ color: ink, fontSize: 12, marginTop: 4 }}>
                        {comment.body}
                      </Text>
                    </View>
                  ))
                )}

                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="Leave a comment or helpful instruction…"
                  placeholderTextColor="#94A3B8"
                  multiline
                  style={{
                    borderWidth: 1,
                    borderColor: '#CBD5E1',
                    borderRadius: 9,
                    padding: 10,
                    minHeight: 58,
                    color: ink,
                    textAlignVertical: 'top',
                  }}
                />

                <Pressable
                  onPress={() => void addComment()}
                  disabled={savingComment || !draft.trim()}
                  style={{
                    alignSelf: 'flex-start',
                    backgroundColor: '#DBEAFE',
                    borderRadius: 9,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    opacity: savingComment || !draft.trim() ? 0.5 : 1,
                  }}
                >
                  <Text
                    style={{
                      color: '#1D4ED8',
                      fontSize: 12,
                      fontWeight: '800',
                    }}
                  >
                    {savingComment ? 'Posting…' : 'Post comment'}
                  </Text>
                </Pressable>
              </View>
            </>
          )}

          {localMessage ? (
            <Text style={{ color: '#2563EB', fontSize: 11 }}>
              {localMessage}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
