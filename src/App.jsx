import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Plus, Search, Send, Settings, X } from "lucide-react";
import { supabase } from "./supabase.js";
import { loadConversations, saveConversations } from "./storage.js";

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

// Pré-remplit le formulaire avec les informations du compte Google (nom, prénoms, e-mail, photo).
function prefillFrom(authUser) {
  const meta = authUser.user_metadata ?? {};
  return {
    lastName: meta.family_name ?? "",
    firstName: meta.given_name ?? "",
    email: authUser.email ?? "",
    avatarUrl: meta.avatar_url ?? meta.picture ?? null,
    country: "",
    language: "",
  };
}

function WelcomeScreen({ onStart }) {
  const [error, setError] = useState("");

  // Connexion avec Google : Supabase gère la redirection et la session.
  async function signInWithGoogle() {
    setError("");
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.href.split("#")[0] },
    });
    if (oauthError) {
      console.error(oauthError);
      setError("Connexion Google impossible. Vérifiez la configuration Supabase.");
    }
  }

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <Brand />
      <h1 className="text-2xl font-semibold">Bienvenue sur bêta</h1>
      <p className="text-sm" style={{ color: COLORS.sageDeep }}>
        Connectez-vous avec votre compte Google, ou créez un compte sans e-mail.
      </p>
      <Button onClick={signInWithGoogle}>Continuer avec Google</Button>
      <button type="button" onClick={onStart} className="cz-focus text-sm underline">
        Continuer sans Google
      </button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

const LANGUAGES = ["Français", "English", "Español", "Português"];

// Redimensionne une photo en carré de 256 px (JPEG compressé) : elle reste légère à stocker.
function readAvatar(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) / 2;
      const sy = (img.height - side) / 2;
      canvas.getContext("2d").drawImage(img, sx, sy, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image illisible"));
    };
    img.src = url;
  });
}

function ProfileScreen({ onDone, initial = null, title = "Votre profil", submitLabel = "Terminer" }) {
  const [lastName, setLastName] = useState(initial?.lastName ?? "");
  const [firstName, setFirstName] = useState(initial?.firstName ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [country, setCountry] = useState(initial?.country || COUNTRY_CODES[0].label);
  const [language, setLanguage] = useState(initial?.language || LANGUAGES[0]);
  const [avatarUrl, setAvatarUrl] = useState(initial?.avatarUrl ?? null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handlePhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setAvatarUrl(await readAvatar(file));
      setError("");
    } catch {
      setError("Cette photo ne peut pas être utilisée. Essayez une autre image.");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const nom = lastName.trim();
    const prenoms = firstName.trim();
    const mail = email.trim().toLowerCase();
    if (nom.length < 2) {
      setError("Entrez votre nom (au moins 2 caractères).");
      return;
    }
    if (prenoms.length < 2) {
      setError("Entrez vos prénoms (au moins 2 caractères).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
      setError("Entrez une adresse e-mail valide.");
      return;
    }
    setLoading(true);
    setError("");

    // Compte anonyme : la vérification par e-mail n'est pas encore activée.
    let {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      const { data, error: authError } = await supabase.auth.signInAnonymously();
      if (authError) {
        console.error(authError);
        setLoading(false);
        setError("Connexion impossible. Vérifiez la configuration Supabase.");
        return;
      }
      session = data.session;
    }

    const { error: saveError } = await supabase.from("profiles").upsert({
      id: session.user.id,
      email: mail,
      name: nom,
      first_name: prenoms,
      country,
      language,
      avatar_url: avatarUrl,
    });
    setLoading(false);
    if (saveError) {
      console.error(saveError);
      setError("Impossible d'enregistrer le profil. Réessayez.");
      return;
    }
    onDone();
  }

  const selectStyle = { backgroundColor: COLORS.parchmentDim, color: COLORS.textDark };
  const previewName = `${firstName} ${lastName}`.trim();

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">{title}</h1>

      {/* Photo de profil */}
      <div className="flex items-center gap-4">
        {avatarUrl ? (
          <img src={avatarUrl} alt="Photo de profil" className="h-20 w-20 rounded-full object-cover" />
        ) : (
          <span
            className="flex h-20 w-20 items-center justify-center rounded-full text-2xl font-medium"
            style={{ backgroundColor: COLORS.parchmentDim, color: COLORS.sageDeep }}
          >
            {previewName ? initialsOf(previewName) : "?"}
          </span>
        )}
        <label className="cz-focus cursor-pointer text-sm underline">
          {avatarUrl ? "Changer la photo" : "Ajouter une photo"}
          <input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
        </label>
      </div>

      <Field
        label="Nom"
        placeholder="Ex. Mensah"
        value={lastName}
        onChange={(e) => {
          setLastName(e.target.value);
          setError("");
        }}
      />
      <Field
        label="Prénoms"
        placeholder="Ex. Koffi Kodjo"
        value={firstName}
        onChange={(e) => {
          setFirstName(e.target.value);
          setError("");
        }}
      />
      <Field
        label="Adresse e-mail"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="vous@exemple.com"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setError("");
        }}
      />

      <label className="block w-full">
        <span className="mb-1 block text-sm font-medium">Pays</span>
        <select
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className="cz-input cz-focus w-full rounded-md px-3 py-2"
          style={selectStyle}
        >
          {COUNTRY_CODES.map((c) => (
            <option key={c.code} value={c.label}>
              {c.label} ({c.code})
            </option>
          ))}
        </select>
      </label>

      <label className="block w-full">
        <span className="mb-1 block text-sm font-medium">Langue</span>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="cz-input cz-focus w-full rounded-md px-3 py-2"
          style={selectStyle}
        >
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </label>

      <ErrorText>{error}</ErrorText>

      <Button type="submit" disabled={loading}>
        {loading ? "Enregistrement…" : submitLabel}
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Ajout de contact (fenêtre modale)
// ---------------------------------------------------------------------------

function AddContactModal({ onClose, onAdd }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const mail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
      setError("Entrez une adresse e-mail valide.");
      return;
    }
    setLoading(true);
    setError("");
    const message = await onAdd(mail);
    setLoading(false);
    if (message) {
      setError(message);
    } else {
      onClose();
    }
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
        <p className="text-sm" style={{ color: COLORS.sageDeep }}>
          Saisissez l'e-mail de la personne : elle doit déjà avoir un compte bêta.
        </p>
        <Field
          label="Adresse e-mail du contact"
          type="email"
          inputMode="email"
          placeholder="contact@exemple.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
          error={error}
        />
        <Button type="submit" disabled={loading}>
          {loading ? "Recherche…" : "Ajouter le contact"}
        </Button>
        <button type="button" onClick={onClose} className="cz-focus text-sm underline">
          Annuler
        </button>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------

// Valeurs par défaut des paramètres (utilisées tant qu'aucun réglage n'est enregistré).
const DEFAULT_SETTINGS = {
  showOnline: true,
  notificationsSound: true,
  readReceipts: true,
  showPhoto: true,
};

// Conversion entre les noms de colonnes Supabase (snake_case) et l'appli (camelCase).
function toRow(userId, s) {
  return {
    user_id: userId,
    show_online: s.showOnline,
    notifications_sound: s.notificationsSound,
    read_receipts: s.readReceipts,
    show_photo: s.showPhoto,
    updated_at: new Date().toISOString(),
  };
}

function fromRow(r) {
  return {
    showOnline: r.show_online,
    notificationsSound: r.notifications_sound,
    readReceipts: r.read_receipts,
    showPhoto: r.show_photo,
  };
}

// Petit bip (synthèse audio du navigateur, aucun fichier à charger).
function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // Son indisponible : la présence reste visible à l'écran.
  }
}

// Présence : suit en temps réel les utilisateurs connectés (Supabase Realtime Presence).
// - visible : si faux, on voit les autres sans apparaître soi-même.
// - soundOn : bip quand un nouvel utilisateur se connecte.
function usePresence(user, visible, soundOn) {
  const [online, setOnline] = useState([]);
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  useEffect(() => {
    const channel = supabase.channel("beta-presence", {
      config: { presence: { key: user.id } },
    });
    let knownIds = null; // null tant que la première liste n'a pas été reçue

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState();
      const ids = Object.keys(state);
      if (knownIds !== null && soundRef.current) {
        const arrived = ids.some((id) => id !== user.id && !knownIds.includes(id));
        if (arrived) playBeep();
      }
      knownIds = ids;
      setOnline(Object.entries(state).map(([id, metas]) => ({ id, ...metas[0] })));
    });

    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED" && visible) {
        await channel.track({
          name: user.name,
          country: user.country,
          online_at: new Date().toISOString(),
        });
      }
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user.id, user.name, user.country, visible]);

  return online;
}

function SectionTitle({ children }) {
  return (
    <p className="text-xs font-semibold" style={{ color: COLORS.sageDeep }}>
      {children}
    </p>
  );
}

function SettingRow({ title, description, checked, onChange, soon = false }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium">
          {title}
          {soon && (
            <span
              className="ml-2 rounded-full px-2 py-0.5 text-[10px]"
              style={{ backgroundColor: COLORS.parchmentDim, color: COLORS.sageDeep }}
            >
              bientôt
            </span>
          )}
        </p>
        <p className="text-xs" style={{ color: COLORS.sageDeep }}>
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className="cz-focus relative h-6 w-11 shrink-0 rounded-full transition-colors"
        style={{ backgroundColor: checked ? COLORS.bronze : COLORS.sageDeep }}
      >
        <span
          className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all"
          style={{ left: checked ? "22px" : "2px" }}
        />
      </button>
    </div>
  );
}

function SettingsModal({ settings, onChange, onEditProfile, onLogout, onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-md flex-col gap-5 overflow-y-auto rounded-xl p-6"
        style={{ backgroundColor: COLORS.parchment, color: COLORS.textDark }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Paramètres</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="cz-focus">
            <X size={20} />
          </button>
        </div>

        <SectionTitle>Mon profil</SectionTitle>
        <Button onClick={onEditProfile}>Modifier mon profil</Button>

        <SectionTitle>Confidentialité</SectionTitle>
        <SettingRow
          title="Statut « en ligne »"
          description="Les autres voient quand vous êtes connecté."
          checked={settings.showOnline}
          onChange={(v) => onChange("showOnline", v)}
        />
        <SettingRow
          title="Photo visible par les autres"
          description="Votre photo est affichée à vos contacts."
          checked={settings.showPhoto}
          onChange={(v) => onChange("showPhoto", v)}
          soon
        />

        <SectionTitle>Messages et notifications</SectionTitle>
        <SettingRow
          title="Accusés de lecture"
          description="Les autres voient quand vous avez lu leurs messages."
          checked={settings.readReceipts}
          onChange={(v) => onChange("readReceipts", v)}
        />
        <SettingRow
          title="Bip à la connexion"
          description="Un son quand un utilisateur se connecte."
          checked={settings.notificationsSound}
          onChange={(v) => onChange("notificationsSound", v)}
        />

        <SectionTitle>Compte</SectionTitle>
        <Button onClick={onLogout}>Se déconnecter</Button>
      </div>
    </div>
  );
}

function ChatApp({ user, onLogout, onProfileUpdated }) {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [showAddContact, setShowAddContact] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [editingProfile, setEditingProfile] = useState(false);
  const seenKey = `beta-seen-${user.id}`;
  const [seen, setSeen] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(seenKey)) ?? {};
    } catch {
      return {};
    }
  });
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

  // Convertit une ligne de la base en message affiché.
  function toMessage(row) {
    return {
      id: row.id,
      sender: row.sender_id === user.id ? "me" : "them",
      text: row.body,
      at: new Date(row.created_at).getTime(),
      readAt: row.read_at ?? null,
    };
  }

  // Range un message dans la bonne discussion, sans doublon.
  function appendMessage(row) {
    const other = row.sender_id === user.id ? row.recipient_id : row.sender_id;
    const message = toMessage(row);
    setConversations((prev) =>
      prev.map((c) =>
        c.id === other && !c.messages.some((x) => x.id === row.id)
          ? { ...c, messages: [...c.messages, message] }
          : c
      )
    );
  }

  // Met à jour un message existant (par exemple : passé à « lu »).
  function updateMessage(row) {
    setConversations((prev) =>
      prev.map((c) => ({
        ...c,
        messages: c.messages.map((m) =>
          m.id === row.id ? { ...m, readAt: row.read_at ?? null } : m
        ),
      }))
    );
  }

  // Nombre de messages reçus et non ouverts dans une discussion.
  function unreadFor(chat) {
    const since = seen[chat.id] ?? 0;
    return chat.messages.filter((m) => m.sender === "them" && m.at > since).length;
  }

  // Marque une discussion comme lue. Si l'option est active, l'expéditeur voit ✓✓.
  function markRead(chatId) {
    const now = Date.now();
    const next = { ...seen, [chatId]: now };
    setSeen(next);
    localStorage.setItem(seenKey, JSON.stringify(next));
    if (settings.readReceipts) {
      supabase
        .from("messages")
        .update({ read_at: new Date(now).toISOString() })
        .eq("recipient_id", user.id)
        .eq("sender_id", chatId)
        .is("read_at", null)
        .then(({ error }) => {
          if (error) console.error(error);
        });
    }
  }

  // Ouvrir une discussion (ou recevoir un message dedans) la marque comme lue.
  useEffect(() => {
    if (activeId !== null) markRead(activeId);
  }, [activeId, active?.messages.length]);

  // Charge les contacts et l'historique des messages depuis Supabase.
  async function loadChats() {
    const { data: links } = await supabase
      .from("contacts")
      .select("contact_id")
      .eq("owner_id", user.id);
    const contactIds = (links ?? []).map((l) => l.contact_id);

    let profiles = [];
    if (contactIds.length > 0) {
      const { data } = await supabase
        .from("profiles")
        .select("id, name, first_name, email")
        .in("id", contactIds);
      profiles = data ?? [];
    }
    const chats = profiles.map((p) => ({
      id: p.id,
      name: [p.first_name, p.name].filter(Boolean).join(" ") || "Contact",
      phone: p.email,
      messages: [],
    }));

    const { data: rows } = await supabase
      .from("messages")
      .select("id, sender_id, recipient_id, body, created_at")
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order("created_at", { ascending: true });

    const byId = Object.fromEntries(chats.map((c) => [c.id, c]));
    for (const m of rows ?? []) {
      const other = m.sender_id === user.id ? m.recipient_id : m.sender_id;
      const chat = byId[other];
      if (chat) {
        chat.messages.push(toMessage(m));
      }
    }
    setConversations(chats);
  }

  // Au démarrage : contacts et messages.
  useEffect(() => {
    loadChats();
  }, [user.id]);

  // Temps réel : nouveaux messages et changements (lu) apparaissent sans recharger la page.
  useEffect(() => {
    const channel = supabase
      .channel("beta-messages")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        (payload) => {
          const row = payload.new;
          if (row.sender_id !== user.id && row.recipient_id !== user.id) return;
          if (payload.eventType === "UPDATE") {
            updateMessage(row);
          } else {
            appendMessage(row);
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user.id]);

  // Paramètres enregistrés dans Supabase (valeurs par défaut si rien n'existe encore).
  useEffect(() => {
    supabase
      .from("user_settings")
      .select("show_online, notifications_sound, read_receipts, show_photo")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setSettings(fromRow(data));
      });
  }, [user.id]);

  // Qui est connecté en ce moment (avec bip à l'arrivée d'un utilisateur si activé).
  const online = usePresence(user, settings.showOnline, settings.notificationsSound);

  async function updateSetting(key, value) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    const { error } = await supabase.from("user_settings").upsert(toRow(user.id, next));
    if (error) console.error(error);
  }

  // Ajoute un contact par e-mail. Renvoie un message d'erreur, ou null si tout va bien.
  async function addContact(email) {
    const { data, error } = await supabase.rpc("add_contact_by_email", { target_email: email });
    if (error) {
      console.error(error);
      return "Impossible d'ajouter ce contact pour l'instant.";
    }
    if (data === "not_found") return "Aucun utilisateur n'utilise cette adresse e-mail.";
    if (data === "self") return "Vous ne pouvez pas vous ajouter vous-même.";
    await loadChats();
    return null;
  }

  // Envoie un message : il est enregistré dans Supabase, puis affiché.
  async function sendMessage(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || activeId === null) return;
    setDraft("");
    const { data, error } = await supabase
      .from("messages")
      .insert({ sender_id: user.id, recipient_id: activeId, body: text })
      .select("id, sender_id, recipient_id, body, created_at")
      .single();
    if (error) {
      console.error(error);
      setDraft(text);
      return;
    }
    appendMessage(data);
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
            <div className="flex items-center gap-3">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
              ) : (
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-medium"
                  style={{ backgroundColor: COLORS.bronze, color: COLORS.textDark }}
                >
                  {initialsOf(user.name)}
                </span>
              )}
              <div>
                <h1 className="text-2xl" style={{ fontFamily: DISPLAY_FONT, color: COLORS.parchment }}>
                  bêta
                </h1>
                <p className="text-xs" style={{ color: COLORS.mutedSage }}>
                  {user.name}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              aria-label="Paramètres"
              title="Paramètres"
              className="cz-focus flex h-9 w-9 items-center justify-center rounded-full"
              style={{ backgroundColor: COLORS.moss }}
            >
              <Settings size={18} color={COLORS.parchment} />
            </button>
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

        <div className="px-5 pb-3">
          <p className="mb-2 text-xs font-medium" style={{ color: COLORS.mutedSage }}>
            Connectés maintenant ({online.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {online.map((p) => (
              <span
                key={p.id}
                className="flex items-center gap-2 rounded-full px-2 py-1 text-xs"
                style={{ backgroundColor: COLORS.moss, color: COLORS.parchment }}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "#4CAF7A" }} />
                {p.name || "Utilisateur"}
                {p.id === user.id ? " (vous)" : ""}
              </span>
            ))}
            {online.length === 0 && (
              <span className="text-xs" style={{ color: COLORS.mutedSage }}>
                Personne d'autre pour l'instant
              </span>
            )}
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
                    {unreadFor(c) > 0 && (
                      <span
                        className="shrink-0 rounded-full px-2 text-xs font-medium"
                        style={{ backgroundColor: COLORS.bronze, color: COLORS.textDark }}
                      >
                        {unreadFor(c)}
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
                    <p className="mt-1 flex justify-end gap-1 text-[10px] opacity-70">
                      {formatTime(m.at)}
                      {m.sender === "me" && <span>{m.readAt ? "✓✓" : "✓"}</span>}
                    </p>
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

      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={updateSetting}
          onEditProfile={() => {
            setShowSettings(false);
            setEditingProfile(true);
          }}
          onLogout={onLogout}
          onClose={() => setShowSettings(false)}
        />
      )}

      {editingProfile && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto p-4"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
        >
          <div className="w-full max-w-md rounded-xl p-6" style={{ backgroundColor: COLORS.parchment, color: COLORS.textDark }}>
            <ProfileScreen
              initial={user}
              title="Modifier mon profil"
              submitLabel="Enregistrer"
              onDone={async () => {
                setEditingProfile(false);
                await onProfileUpdated();
              }}
            />
            <button
              type="button"
              onClick={() => setEditingProfile(false)}
              className="cz-focus mt-4 w-full text-sm underline"
            >
              Annuler
            </button>
          </div>
        </div>
      )}

      {showAddContact && (
        <AddContactModal onClose={() => setShowAddContact(false)} onAdd={addContact} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Composant racine : aiguille selon l'étape d'inscription
// ---------------------------------------------------------------------------

export default function App() {
  const [screen, setScreen] = useState("loading");
  const [prefill, setPrefill] = useState(null);
  const [user, setUser] = useState(null);

  // Retrouve la session enregistrée dans le navigateur, puis choisit l'écran à afficher.
  async function loadUser() {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session) {
      setScreen("welcome");
      return;
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("name, first_name, email, language, avatar_url, country")
      .eq("id", session.user.id)
      .maybeSingle();
    const fullName = [profile?.first_name, profile?.name].filter(Boolean).join(" ");
    const current = {
      id: session.user.id,
      name: fullName,
      lastName: profile?.name ?? "",
      firstName: profile?.first_name ?? "",
      email: profile?.email ?? "",
      language: profile?.language ?? "",
      country: profile?.country ?? "",
      avatarUrl: profile?.avatar_url ?? null,
    };
    setUser(current);
    if (current.name) {
      setScreen("app");
    } else {
      setPrefill(prefillFrom(session.user));
      setScreen("profile");
    }
  }

  useEffect(() => {
    loadUser();
  }, []);

  async function logout() {
    await supabase.auth.signOut();
    setUser(null);
    setScreen("welcome");
  }

  if (screen === "loading") {
    return (
      <Shell>
        <p className="text-sm" style={{ color: COLORS.mutedSage }}>
          Chargement…
        </p>
      </Shell>
    );
  }

  if (screen === "welcome") {
    return (
      <Shell>
        <AuthCard>
          <WelcomeScreen onStart={() => setScreen("profile")} />
        </AuthCard>
      </Shell>
    );
  }

  if (screen === "profile") {
    return (
      <Shell>
        <AuthCard>
          <ProfileScreen onDone={loadUser} initial={prefill} />
        </AuthCard>
      </Shell>
    );
  }

  return <ChatApp user={user} onLogout={logout} onProfileUpdated={loadUser} />;
}
