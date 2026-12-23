export async function api(path, method = "GET", body) {
  let response;
  try {
    response = await fetch("/api/" + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw Error("Cannot reach the server. Check the connection and retry.");
  }
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    if (response.status === 401 && !["login", "me"].includes(path))
      window.dispatchEvent(new Event("expired"));
    throw Error(data?.error || "Unexpected server response. Try again.");
  }
  return data;
}
