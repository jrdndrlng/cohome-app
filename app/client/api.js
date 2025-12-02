import AsyncStorage from "@react-native-async-storage/async-storage";

const API_URL = "http://localhost:3000"; // replace with LAN IP for device testing

async function request(method, endpoint, data) {
  const token = await AsyncStorage.getItem("token");

  const res = await fetch(`${API_URL}${endpoint}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: token ? `Bearer ${token}` : undefined,
    },
    body: data ? JSON.stringify(data) : undefined,
  });

  const json = await res.json();

  if (!res.ok) throw new Error(json.message || "Request failed");

  return json;
}

export default {
  post: (endpoint, data) => request("POST", endpoint, data),
  get: (endpoint) => request("GET", endpoint),
};
