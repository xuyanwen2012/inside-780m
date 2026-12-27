// The service in server/serve.py. It is only there when the page comes from it, so nothing is asked anywhere else.
import { lang, t } from "./lang.js";

export let service = null;

export async function connect() {
  if (!["localhost", "127.0.0.1"].includes(location.hostname)) return null;
  try {
    const reply = await fetch("api/status");
    if (reply.ok) service = await reply.json();
  } catch { /* a plain file server */ }
  return service;
}

export async function ask(what, body) {
  let reply;
  try {
    reply = await fetch(`api/${what}`, {
      method: "POST", headers: { "Content-Type": "application/json", "X-Inside-780M": "1", "X-Language": lang }, body: JSON.stringify(body),
    });
  } catch { throw new Error(t("The local service does not answer. Is it still running?", "本地服务没有回应。它还在运行吗？")); }
  const answer = await reply.json().catch(() => ({ error: t(`The service failed: ${reply.status}`, `服务出错：${reply.status}`) }));
  if (!reply.ok) throw new Error(answer.error);
  return answer;
}
