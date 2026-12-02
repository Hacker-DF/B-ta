import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Plus, Search, Send, X } from "lucide-react";

// ---------------------------------------------------------------------------
// Constantes de style et de données
// ---------------------------------------------------------------------------

const COLORS = {
  bg: "#1C2620",
  bgDeep: "#141C17",
  parchment: "#F6F0E4",
  parchmentDim: "#EDE4D2",
  bronze: "#C08A4E",
  bronzeDeep: "#A9743B",
  sage: "#8FA888",
  sageDeep: "#5F7A62",
  moss: "#3A4A3F",
  textDark: "#2A231A",
  mutedSage: "#8CA089",
  rose: "#B97C77",
  slate: "#6E8FA3",
  lavender: "#9C8AA6",
};

const AVATAR_COLORS = [COLORS.bronze, COLORS.sage, COLORS.rose, COLORS.slate, COLORS.lavender];

const COUNTRY_CODES = [
  { code: "+228", label: "Togo" },
  { code: "+229", label: "Bénin" },
  { code: "+225", label: "Côte d'Ivoire" },
  { code: "+221", label: "Sénégal" },
  { code: "+33", label: "France" },
];

const FONT = "'Karla', sans-serif";
const DISPLAY_FONT = "'Fraunces', serif";

const STYLE_BLOCK = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Karla:wght@400;500;600;700&display=swap');

@keyframes riseIn {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.cz-focus:focus-visible {
  outline: 2px solid ${COLORS.bronze};
  outline-offset: 2px;
}

.cz-input {
  outline: none;
}

.cz-row {
  background-color: transparent;
  transition: background-color 0.15s ease;
}
.cz-row:hover {
  background-color: rgba(58, 74, 63, 0.5);
}
.cz-row-active,
.cz-row-active:hover {
  background-color: ${COLORS.moss};
}

.cz-btn-primary {
  background-color: ${COLORS.bronze};
  transition: background-color 0.15s ease;
}
.cz-btn-primary:hover {
  background-color: ${COLORS.bronzeDeep};
}

@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
`;

// ---------------------------------------------------------------------------
// Fonctions utilitaires
// ---------------------------------------------------------------------------

const onlyDigits = (value) => value.replace(/\D/g, "");

function initialsOf(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

// Couleur stable pour un contact : la même personne garde toujours la même couleur.
function avatarColorFor(text) {
  const sum = [...text].reduce((total, char) => total + char.charCodeAt(0), 0);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

// ---------------------------------------------------------------------------
// Composants réutilisables
// ---------------------------------------------------------------------------

function Shell({ children }) {
  return (
    <div
      className="flex min-h-screen w-full items-center justify-center p-4"
      style={{ backgroundColor: COLORS.bg, fontFamily: FONT }}
    >
      <style>{STYLE_BLOCK}</style>
      {children}
    </div>
  );
}

function AuthCard({ children }) {
  return (
    <div
      className="w-full max-w-md rounded-xl p-6"
      style={{ backgroundColor: COLORS.parchment, color: COLORS.textDark }}
    >
      {children}
    </div>
  );
}

function Brand() {
  return (
    <p className="text-center text-5xl font-semibold" style={{ fontFamily: DISPLAY_FONT, color: COLORS.textDark }}>
      bêta
    </p>
  );
}

function ErrorText({ children }) {
  if (!children) return null;
  return (
    <p className="mt-1 text-sm" style={{ color: "#A23B2C" }}>
      {children}
    </p>
  );
}

function Button({ children, type = "button", disabled, ...props }) {
  return (
    <button
      type={type}
      disabled={disabled}
      className="cz-btn-primary cz-focus w-full rounded-md py-2 font-medium disabled:opacity-50"
      style={{ color: COLORS.textDark }}
      {...props}
    >
      {children}
    </button>
  );
}

function Field({ label, error, ...inputProps }) {
  return (
    <label className="block w-full">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <input
        className="cz-input cz-focus w-full rounded-md px-3 py-2"
        style={{ backgroundColor: COLORS.parchmentDim, color: COLORS.textDark }}
        {...inputProps}
      />
      <ErrorText>{error}</ErrorText>
    </label>
  );
}

// Sélecteur d'indicatif + champ de numéro, comme dans WhatsApp.
function PhoneField({ code, onCodeChange, number, onNumberChange, error }) {
  return (
    <div className="w-full">
      <span className="mb-1 block text-sm font-medium">Numéro de téléphone</span>
      <div className="flex gap-2">
        <select
          value={code}
          onChange={(e) => onCodeChange(e.target.value)}
          aria-label="Indicatif pays"
          className="cz-input cz-focus rounded-md px-2 py-2"
          style={{ backgroundColor: COLORS.parchmentDim, color: COLORS.textDark }}
        >
          {COUNTRY_CODES.map((country) => (
            <option key={country.code} value={country.code}>
              {country.code} {country.label}
            </option>
          ))}
        </select>
        <input
          type="tel"
          inputMode="tel"
          value={number}
          onChange={(e) => onNumberChange(onlyDigits(e.target.value))}
          placeholder="90123456"
          aria-label="Numéro de téléphone"
          className="cz-input cz-focus min-w-0 flex-1 rounded-md px-3 py-2"
          style={{ backgroundColor: COLORS.parchmentDim, color: COLORS.textDark }}
        />
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Parcours d'inscription : accueil → numéro → code → nom
// ---------------------------------------------------------------------------

function WelcomeScreen({ onStart }) {
  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <Brand />
      <h1 className="text-2xl font-semibold">Bienvenue sur bêta</h1>
      <p className="text-sm" style={{ color: COLORS.sageDeep }}>
        Appuyez sur « Accepter et continuer » pour créer votre compte et discuter avec vos contacts.
      </p>
      <Button onClick={onStart}>Accepter et continuer</Button>
    </div>
  );
}

function PhoneScreen({ onNext }) {
  const [code, setCode] = useState(COUNTRY_CODES[0].code);
  const [number, setNumber] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (number.length < 6 || number.length > 12) {
      setError("Entrez un numéro de 6 à 12 chiffres.");
      return;
    }
    onNext(`${code} ${number}`);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">Entrez votre numéro</h1>
      <p className="text-sm" style={{ color: COLORS.sageDeep }}>
        bêta vous enverra un code de vérification par SMS.
      </p>
      <PhoneField
        code={code}
        onCodeChange={setCode}
        number={number}
        onNumberChange={(value) => {
          setNumber(value);
          setError("");
        }}
        error={error}
      />
      <Button type="submit">Suivant</Button>
    </form>
  );
}

function CodeScreen({ phone, onVerified, onChangeNumber }) {
  const [digits, setDigits] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (digits.length !== 6) {
      setError("Le code contient 6 chiffres.");
      return;
    }
    onVerified();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">Vérification</h1>
      <p className="text-sm" style={{ color: COLORS.sageDeep }}>
        Saisissez le code à 6 chiffres envoyé au {phone}.
      </p>
      <p className="text-xs" style={{ color: COLORS.sageDeep }}>
        Mode démonstration : tout code à 6 chiffres est accepté.
      </p>
      <Field
        label="Code de vérification"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="123456"
        value={digits}
        onChange={(e) => {
          setDigits(onlyDigits(e.target.value));
          setError("");
        }}
        error={error}
      />
      <Button type="submit">Vérifier</Button>
      <button type="button" onClick={onChangeNumber} className="cz-focus text-sm underline">
        Modifier le numéro
      </button>
    </form>
  );
}

function ProfileScreen({ onDone }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError("Entrez un nom d'au moins 2 caractères.");
      return;
    }
    onDone(trimmed);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">Votre profil</h1>
      <p className="text-sm" style={{ color: COLORS.sageDeep }}>
        Ce nom sera visible par vos contacts.
      </p>
      <Field
        label="Votre nom"
        placeholder="Ex. Koffi Mensah"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setError("");
        }}
        error={error}
      />
      <Button type="submit">Terminer</Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Ajout de contact (fenêtre modale)
// ---------------------------------------------------------------------------

function AddContactModal({ existingPhones, onClose, onAdd }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState(COUNTRY_CODES[0].code);
  const [number, setNumber] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Entrez le nom du contact.");
      return;
    }
    if (number.length < 6 || number.length > 12) {
      setError("Entrez un numéro de 6 à 12 chiffres.");
      return;
    }
    const phone = `${code} ${number}`;
    if (existingPhones.includes(phone)) {
      setError("Ce numéro est déjà dans vos contacts.");
      return;
    }
    onAdd({ name: trimmed, phone });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-md flex-col gap-4 rounded-xl p-6"
        style={{ backgroundColor: COLORS.parchment, color: COLORS.textDark }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Ajouter un contact</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="cz-focus">
            <X size={20} />
          </button>
        </div>

        <Field
          label="Nom du contact"
          placeholder="Ex. Léa Fontaine"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
        />
        <PhoneField
          code={code}
          onCodeChange={setCode}
          number={number}
          onNumberChange={(value) => {
            setNumber(value);
            setError("");
          }}
        />
        <ErrorText>{error}</ErrorText>

        <Button type="submit">Ajouter le contact</Button>
        <button type="button" onClick={onClose} className="cz-focus text-sm underline">
          Annuler
        </button>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Application principale : liste des discussions et fil de messages
// ---------------------------------------------------------------------------

function ChatApp({ user, onLogout }) {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [showAddContact, setShowAddContact] = useState(false);
  const scrollRef = useRef(null);

  const active = conversations.find((c) => c.id === activeId);
  const visibleConversations = conversations.filter((c) =>
    c.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeId, conversations]);

  function addContact({ name, phone }) {
    const id = Date.now();
    setConversations((prev) => [{ id, name, phone, messages: [] }, ...prev]);
    setActiveId(id);
    setShowAddContact(false);
  }

  function sendMessage(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || activeId === null) return;
    const now = Date.now();
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeId
          ? { ...c, messages: [...c.messages, { id: now, sender: "me", text, at: now }] }
          : c
      )
    );
    setDraft("");
  }

  return (
    <div className="flex h-screen w-full" style={{ backgroundColor: COLORS.bg, fontFamily: FONT }}>
      <style>{STYLE_BLOCK}</style>

      {/* Colonne gauche : en-tête, recherche, liste */}
      <aside
        className={`${activeId !== null ? "hidden md:flex" : "flex"} w-full flex-col md:w-80`}
        style={{ backgroundColor: COLORS.bgDeep, borderRight: `1px solid ${COLORS.moss}` }}
      >
        <div className="px-5 pt-6 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl" style={{ fontFamily: DISPLAY_FONT, color: COLORS.parchment }}>
                bêta
              </h1>
              <p className="text-xs" style={{ color: COLORS.mutedSage }}>
                {user.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddContact(true)}
              aria-label="Ajouter un contact"
              title="Ajouter un contact"
              className="cz-btn-primary cz-focus flex h-9 w-9 items-center justify-center rounded-full"
            >
              <Plus size={18} color={COLORS.textDark} />
            </button>
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-md px-3 py-2" style={{ backgroundColor: COLORS.moss }}>
            <Search size={16} color={COLORS.mutedSage} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une discussion"
              aria-label="Rechercher une discussion"
              className="cz-input cz-focus w-full bg-transparent text-sm"
              style={{ color: COLORS.parchment }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-4">
          {visibleConversations.length === 0 && (
            <p className="px-3 py-6 text-center text-sm" style={{ color: COLORS.mutedSage }}>
              {conversations.length === 0
                ? "Aucune discussion. Appuyez sur + pour ajouter un contact."
                : "Aucun résultat."}
            </p>
          )}

          {visibleConversations.map((c) => {
            const last = c.messages[c.messages.length - 1];
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveId(c.id)}
                className={`cz-row cz-focus flex w-full items-center gap-3 rounded-md px-3 py-3 text-left ${
                  activeId === c.id ? "cz-row-active" : ""
                }`}
              >
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-medium"
                  style={{ backgroundColor: avatarColorFor(c.name), color: COLORS.textDark }}
                >
                  {initialsOf(c.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-medium" style={{ color: COLORS.parchment }}>
                      {c.name}
                    </span>
                    {last && (
                      <span className="shrink-0 text-xs" style={{ color: COLORS.mutedSage }}>
                        {formatTime(last.at)}
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs" style={{ color: COLORS.mutedSage }}>
                    {last ? `${last.sender === "me" ? "Vous : " : ""}${last.text}` : c.phone}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="p-4">
          <button
            type="button"
            onClick={onLogout}
            className="cz-focus w-full rounded-md py-2 text-sm"
            style={{ color: COLORS.mutedSage, border: `1px solid ${COLORS.moss}` }}
          >
            Se déconnecter
          </button>
        </div>
      </aside>

      {/* Colonne droite : fil de la discussion */}
      <main
        className={`${activeId !== null ? "flex" : "hidden md:flex"} flex-1 flex-col`}
        style={{ backgroundColor: COLORS.parchment }}
      >
        {active ? (
          <>
            <header className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: `1px solid ${COLORS.parchmentDim}` }}>
              <button
                type="button"
                className="cz-focus md:hidden"
                onClick={() => setActiveId(null)}
                aria-label="Retour à la liste"
              >
                <ArrowLeft size={20} color={COLORS.textDark} />
              </button>
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-medium"
                style={{ backgroundColor: avatarColorFor(active.name), color: COLORS.textDark }}
              >
                {initialsOf(active.name)}
              </span>
              <div>
                <p className="text-sm font-medium" style={{ color: COLORS.textDark }}>
                  {active.name}
                </p>
                <p className="text-xs" style={{ color: COLORS.sageDeep }}>
                  {active.phone}
                </p>
              </div>
            </header>

            <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4">
              {active.messages.length === 0 && (
                <p className="py-10 text-center text-sm" style={{ color: COLORS.sageDeep }}>
                  Dites bonjour à {active.name} !
                </p>
              )}
              {active.messages.map((m) => (
                <div
                  key={m.id}
                  className={`mb-3 flex ${m.sender === "me" ? "justify-end" : "justify-start"}`}
                  style={{ animation: "riseIn 0.25s ease-out" }}
                >
                  <div
                    className="max-w-xs break-words px-4 py-2 text-sm md:max-w-sm"
                    style={{
                      backgroundColor: m.sender === "me" ? COLORS.bronze : COLORS.parchmentDim,
                      color: COLORS.textDark,
                      borderRadius: m.sender === "me" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                    }}
                  >
                    <p>{m.text}</p>
                    <p className="mt-1 text-right text-[10px] opacity-70">{formatTime(m.at)}</p>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={sendMessage}
              className="flex items-center gap-3 px-5 py-4"
              style={{ borderTop: `1px solid ${COLORS.parchmentDim}` }}
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Écrivez un message…"
                aria-label="Écrire un message"
                className="cz-input cz-focus flex-1 rounded-full px-4 py-2 text-sm"
                style={{ backgroundColor: COLORS.parchmentDim, color: COLORS.textDark }}
              />
              <button
                type="submit"
                aria-label="Envoyer"
                className="cz-btn-primary cz-focus flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              >
                <Send size={16} color={COLORS.textDark} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <p className="text-lg" style={{ fontFamily: DISPLAY_FONT, color: COLORS.textDark }}>
              {conversations.length === 0 ? "Bienvenue sur bêta" : "Choisissez une discussion"}
            </p>
            <p className="text-sm" style={{ color: COLORS.sageDeep }}>
              {conversations.length === 0
                ? "Ajoutez un contact avec le bouton + pour commencer à discuter."
                : "Sélectionnez une discussion à gauche."}
            </p>
          </div>
        )}
      </main>

      {showAddContact && (
        <AddContactModal
          existingPhones={conversations.map((c) => c.phone)}
          onClose={() => setShowAddContact(false)}
          onAdd={addContact}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Composant racine : aiguille selon l'étape d'inscription
// ---------------------------------------------------------------------------

export default function App() {
  const [screen, setScreen] = useState("welcome");
  const [phone, setPhone] = useState("");
  const [user, setUser] = useState(null);

  if (screen === "welcome") {
    return (
      <Shell>
        <AuthCard>
          <WelcomeScreen onStart={() => setScreen("phone")} />
        </AuthCard>
      </Shell>
    );
  }

  if (screen === "phone") {
    return (
      <Shell>
        <AuthCard>
          <PhoneScreen
            onNext={(value) => {
              setPhone(value);
              setScreen("code");
            }}
          />
        </AuthCard>
      </Shell>
    );
  }

  if (screen === "code") {
    return (
      <Shell>
        <AuthCard>
          <CodeScreen phone={phone} onVerified={() => setScreen("profile")} onChangeNumber={() => setScreen("phone")} />
        </AuthCard>
      </Shell>
    );
  }

  if (screen === "profile") {
    return (
      <Shell>
        <AuthCard>
          <ProfileScreen
            onDone={(name) => {
              setUser({ name, phone });
              setScreen("app");
            }}
          />
        </AuthCard>
      </Shell>
    );
  }

  return (
    <ChatApp
      user={user}
      onLogout={() => {
        setUser(null);
        setPhone("");
        setScreen("welcome");
      }}
    />
  );
}
