export async function update(updates, method, api) {
  let bodySend;

  if (method !== "GET" && updates != null) {
    bodySend = JSON.stringify(updates);
  }

  const response = await fetch(`${import.meta.env.BASE_URL}api/${api}`, {
    method: method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: bodySend,
  });

  const data = await response.json();
  return data;
}
