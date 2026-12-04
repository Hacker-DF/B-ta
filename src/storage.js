// Base de données locale : tout est stocké dans le navigateur (localStorage).
// Les données restent après un rechargement, mais seulement sur cet appareil et ce navigateur.

const SESSION_KEY = "beta-session";

// Lit une valeur JSON ; renvoie `fallback` si elle est absente ou illisible.
function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

// Session de l'utilisateur connecté : { name, phone } ou null.
export function loadSession() {
  return readJson(SESSION_KEY, null);
}

export function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

// Discussions d'un compte. Chaque numéro de téléphone a ses propres données.
export function loadConversations(phone) {
  return readJson(`beta-chats-${phone}`, []);
}

export function saveConversations(phone, conversations) {
  localStorage.setItem(`beta-chats-${phone}`, JSON.stringify(conversations));
}
