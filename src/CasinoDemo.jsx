import React, { useEffect, useState } from "react";

const cls = (...arr) => arr.filter(Boolean).join(" ");
const currency = (n) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

const API_URL = "/api.php";

async function api(action, data = {}, withAuth = false) {
  const headers = { "Content-Type": "application/json" };
  if (withAuth) {
    const t = localStorage.getItem("jwt");
    if (t) {
      try {
        const token = JSON.parse(t);
        headers["Authorization"] = "Bearer " + token;
      } catch {
        // Si le parsing échoue, utiliser directement la valeur
        headers["Authorization"] = "Bearer " + t;
      }
    }
  }

  const res = await fetch(API_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({ action, ...data }),
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  if (!res.ok) throw new Error(json?.error || `HTTP ${res.status} ${text?.slice?.(0, 120) || ""}`);
  if (!json || typeof json !== "object") throw new Error("Réponse vide ou invalide de l’API.");
  if (json.error) throw new Error(json.error);
  return json;
}

function placeholderImage(title = "Jeu") {
  return (
    "data:image/svg+xml;utf8," +
    encodeURIComponent(`
<svg xmlns='http://www.w3.org/2000/svg' width='640' height='360' viewBox='0 0 640 360'>
  <defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%' stop-color='#111827'/><stop offset='100%' stop-color='#0b0f19'/></linearGradient></defs>
  <rect width='640' height='360' rx='24' fill='url(#g)'/>
  <g fill='#facc15' font-family='Inter, system-ui, Arial' text-anchor='middle'>
    <text x='320' y='180' font-weight='700' font-size='36'>${title}</text>
  </g>
</svg>`)
  );
}

const GAMES = [
  { id: "g1", title: "Trésor Aztec", cat: "slots", provider: "Studio A", rtp: 96.2, volatility: "Moyenne", image: "/images/games/aztec-treasure.jpg" },
  { id: "g2", title: "Roulette Royale", cat: "table", provider: "Studio B", rtp: 97.3, volatility: "—", image: "/images/games/roulette-royale.jpg" },
  { id: "g3", title: "Blackjack Pro", cat: "table", provider: "Studio B", rtp: 99.4, volatility: "—", image: "/images/games/blackjack-pro.jpg" },
  { id: "g4", title: "Mine d'Or", cat: "slots", provider: "Studio C", rtp: 95.1, volatility: "Élevée", image: "/images/games/mine-or.jpg" },
  { id: "g5", title: "Mega Roue (Live)", cat: "live", provider: "Studio Live", rtp: 95.8, volatility: "—", image: "/images/games/mega-roue.jpg" },
  { id: "g6", title: "Fortune Fruits", cat: "slots", provider: "Studio A", rtp: 96.0, volatility: "Faible", image: "/images/games/fortune-fruits.jpg" },
  { id: "g7", title: "Jackpot Nuit", cat: "jackpot", provider: "Studio D", rtp: 94.0, volatility: "Très élevée", image: "/images/games/jackpot-nuit.jpg" },
  { id: "g8", title: "Poker 3 Cartes", cat: "table", provider: "Studio B", rtp: 97.7, volatility: "—", image: "/images/games/poker-3cartes.jpg" },
  { id: "g9", title: "Wild West", cat: "slots", provider: "Studio C", rtp: 96.7, volatility: "Élevée", image: "/images/games/wild-west.jpg" },
  { id: "g10", title: "Lightning Roulette", cat: "live", provider: "Studio Live", rtp: 97.1, volatility: "—", image: "/images/games/lightning-roulette.jpg" },
  { id: "g11", title: "Bingo Pop", cat: "pop", provider: "Studio Fun", rtp: 95.0, volatility: "Faible", image: "/images/games/bingo-pop.jpg" },
  { id: "g12", title: "Book of Luck", cat: "slots", provider: "Studio E", rtp: 96.4, volatility: "Moyenne", image: "/images/games/book-of-luck.jpg" },
];

const LS = { session: "cv_session" };
const loadSession = () => {
  try {
    return JSON.parse(localStorage.getItem(LS.session) || "null");
  } catch {
    return null;
  }
};
const saveSession = (s) => {
  try {
    localStorage.setItem(LS.session, JSON.stringify(s));
  } catch {}
};

const Badge = ({ children }) => (
  <span className="inline-flex items-center rounded-full border border-gray-700 bg-gray-900/60 px-2.5 py-1 text-xs font-medium text-gray-200">
    {children}
  </span>
);
const Button = ({ children, onClick, variant = "primary", className = "", type = "button", disabled }) => {
  const base =
    "inline-flex items-center justify-center rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg transition active:scale-[.98] disabled:opacity-60";
  const styles = {
    primary: "bg-gradient-to-r from-yellow-400 to-yellow-600 text-black font-bold hover:brightness-110",
    outline: "border border-gray-700 text-gray-200 hover:bg-gray-800",
    ghost: "text-gray-300 hover:bg-gray-800",
  };
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={cls(base, styles[variant], className)}>
      {children}
    </button>
  );
};
const Card = ({ children, className = "" }) => (
  <div className={cls("rounded-2xl border border-gray-800 bg-gradient-to-b from-gray-900 to-black shadow-lg hover:shadow-yellow-500/10 transition", className)}>
    {children}
  </div>
);
const Input = ({ label, ...props }) => (
  <label className="grid gap-1 text-sm">
    <span className="font-medium text-gray-200">{label}</span>
    <input
      {...props}
      className="w-full rounded-2xl border border-gray-700 bg-black/60 text-gray-100 px-3 py-3 outline-none focus:ring-2 focus:ring-yellow-500"
    />
  </label>
);

const Header = ({ navigate, route, session, onLogout }) => {
  const handleDeposit = () => {
    if (!session) {
      navigate("login");
    } else {
      navigate("payment");
    }
  };
  
  return (
    <header className="sticky top-0 z-50 backdrop-blur bg-black/70 border-b border-gray-800">
      <div className="mx-auto max-w-7xl px-4 py-3 flex items-center gap-3 text-gray-100">
        <div onClick={() => navigate("home")} className="flex items-center gap-2 cursor-pointer">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-yellow-400 to-purple-600 grid place-items-center text-black font-extrabold">CV</div>
          <div className="font-extrabold text-lg">Casino Vitrine</div>
        </div>
        <nav className="ml-6 flex gap-2">
          <Button variant={route === "home" ? "primary" : "ghost"} onClick={() => navigate("home")}>Accueil</Button>
          <Button variant={route === "casino" ? "primary" : "ghost"} onClick={() => navigate("casino")}>Casino</Button>
          <Button variant={route === "promos" ? "primary" : "ghost"} onClick={() => navigate("promos")}>Promotions</Button>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {session ? (
            <>
              <Badge>
                💰 <span className="text-yellow-400">{currency(session.balance || 0)}</span>
              </Badge>
              <Button variant="outline" onClick={handleDeposit}>Déposer</Button>
              <Button variant="outline" onClick={() => navigate("dashboard")}>Tableau de bord</Button>
              <Button onClick={onLogout}>Déconnexion</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => navigate("login")}>Connexion</Button>
              <Button onClick={() => navigate("register")}>S'inscrire</Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

function Hero({ onCta }) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-12 text-center">
      <h1 className="text-3xl sm:text-5xl font-extrabold mb-4 text-yellow-400">Bienvenue sur Casino Vitrine</h1>
      <p className="text-lg text-gray-300 mb-6">Jouez, déposez en crypto et profitez de nos jeux exclusifs.</p>
      <Button onClick={onCta}>Commencer</Button>
    </section>
  );
}

function GamesGrid({ onPlay }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      <h2 className="text-2xl font-bold mb-6">Jeux populaires</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {GAMES.map((g) => (
          <Card key={g.id} className="p-0 overflow-hidden group cursor-pointer" onClick={() => onPlay(g)}>
            <img
              src={g.image || placeholderImage(g.title)}
              alt={g.title}
              className="w-full h-40 object-cover group-hover:scale-105 transition"
            />
            <div className="p-4">
              <div className="font-bold text-lg">{g.title}</div>
              <div className="text-xs text-gray-400">{g.provider}</div>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}

function PromotionsPage({ navigate, session }) {
  const promos = [
    { id: 1, title: "Bonus de bienvenue 100%", text: "Votre premier dépôt est doublé." },
    { id: 2, title: "Tournois exclusifs", text: "Classements et récompenses." },
    { id: 3, title: "Cashback hebdo", text: "5% de retour." },
  ];
  
  const handleDeposit = () => {
    if (!session) {
      navigate("login");
    } else {
      navigate("payment");
    }
  };
  
  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:py-10 grid gap-4 text-gray-100">
      <h2 className="text-xl sm:text-2xl font-bold">Promotions</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
        {promos.map((p) => (
          <Card key={p.id} className="p-4">
            <div className="text-lg font-semibold text-yellow-400">{p.title}</div>
            <p className="text-sm text-gray-300 mt-2">{p.text}</p>
            <Button className="mt-4 w-full" onClick={handleDeposit}>
              Déposer
            </Button>
          </Card>
        ))}
      </div>
    </section>
  );
}

function DashboardPage({ session, navigate }) {
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (session) {
      api("wallet-solde", {}, true)
        .then(res => {
          setBalance(res.solde || 0);
          setLoading(false);
        })
        .catch(e => {
          setError(e.message);
          setLoading(false);
        });
    } else {
      setLoading(false);
    }
  }, [session]);

  if (!session) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-10 text-center">
        <h2 className="text-2xl font-bold mb-4">Tableau de bord</h2>
        <p className="text-gray-400 mb-4">Vous devez être connecté pour accéder à votre tableau de bord.</p>
        <Button onClick={() => navigate("login")}>Se connecter</Button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 text-gray-100">
      <h2 className="text-2xl font-bold mb-6">Tableau de bord</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6">
          <div className="text-sm text-gray-400 mb-2">Solde actuel</div>
          <div className="text-3xl font-bold text-yellow-400">
            {loading ? "Chargement..." : error ? "Erreur" : currency(balance)}
          </div>
        </Card>
        <Card className="p-6">
          <div className="text-sm text-gray-400 mb-2">Email</div>
          <div className="text-lg font-semibold">{session.email}</div>
        </Card>
      </div>
      {error && <div className="mt-4 text-red-400 text-sm">{error}</div>}
    </section>
  );
}

function PaymentPage({ session, onBack, onPaid, navigate }) {
  const [amount, setAmount] = useState("50");
  const [crypto, setCrypto] = useState("SOL");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  
  // Rediriger vers login si pas de session
  useEffect(() => {
    if (!session && navigate) {
      navigate("login");
    }
  }, [session, navigate]);

  const CRYPTOS = [
    { value: "SOL", label: "Solana (SOL)" },
    { value: "BTC", label: "Bitcoin (BTC)" },
    { value: "ETH", label: "Ethereum (ETH)" },
    { value: "USDT-TRC20", label: "Tether (USDT TRC20)" },
    { value: "USDT-ERC20", label: "Tether (USDT ERC20)" },
    { value: "LTC", label: "Litecoin (LTC)" },
    { value: "XMR", label: "Monero (XMR)" }
  ];

  useEffect(() => {
    setAddress("");
    setError("");
    api("get-crypto-address", { crypto })
      .then(res => {
        if (res.address && res.address.trim()) {
          setAddress(res.address);
        } else {
          setError("Adresse de dépôt non configurée pour cette crypto. Veuillez contacter le support.");
        }
      })
      .catch(e => setError(e.message || "Impossible de récupérer l'adresse de dépôt"));
  }, [crypto]);

  async function handlePay() {
    if (!session) {
      setError("Vous devez être connecté pour effectuer un dépôt.");
      return;
    }
    
    setLoading(true);
    setError("");
    setSuccess(false);
    try {
      const payload = {
        amount: Number(amount),
        crypto,
      };
      // Envoyer avec authentification (withAuth = true)
      await api("send-depot-mail", payload, true);
      setSuccess(true);
      setTimeout(() => {
        onPaid && onPaid();
      }, 1800);
    } catch (e) {
      setError(e.message || "Erreur lors du dépôt.");
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    if (address) {
      navigator.clipboard.writeText(address);
    }
  }

  return (
    <section className="mx-auto max-w-md px-4 py-10 text-gray-100">
      <h2 className="text-2xl font-bold mb-6">Paiement requis pour jouer</h2>
      <div className="grid gap-4">
        <Input
          label="Montant (€)"
          type="number"
          min="10"
          step="1"
          value={amount}
          onChange={e => setAmount(e.target.value)}
        />
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-gray-200">Crypto</span>
          <select
            className="w-full rounded-2xl border border-gray-700 bg-black/60 text-gray-100 px-3 py-3 outline-none focus:ring-2 focus:ring-yellow-500"
            value={crypto}
            onChange={e => setCrypto(e.target.value)}
          >
            {CRYPTOS.map(c => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </label>
        {address && (
          <div className="bg-gray-800 rounded-xl p-3 flex items-center justify-between">
            <span className="break-all">{address}</span>
            <button className="ml-2 px-2 py-1 bg-yellow-500 text-black rounded" onClick={handleCopy}>Copier</button>
          </div>
        )}
        {error && <div className="text-sm text-red-400">{error}</div>}
        {success && <div className="text-green-400 font-semibold">Dépôt envoyé, vous recevrez les instructions.</div>}
        <div className="flex gap-2">
          <Button variant="outline" onClick={onBack} disabled={loading}>Retour</Button>
          <Button onClick={handlePay} disabled={loading || !address}>Payer maintenant</Button>
        </div>
      </div>
    </section>
  );
}

function LoginForm({ onDone, goRegister }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await api("login", { email, password });
      localStorage.setItem("jwt", JSON.stringify(res.token));
      // Récupérer le profil utilisateur
      try {
        const profile = await api("user-profile", {}, true);
        const session = { 
          email: profile.email || email, 
          id: profile.id,
          hasDeposit: false,
          balance: 0
        };
        onDone && onDone(session);
      } catch {
        // Si le profil échoue, utiliser les données de base
        onDone && onDone({ email, hasDeposit: false, balance: 0 });
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="max-w-xs mx-auto mt-10 p-6 bg-gray-900 rounded-2xl" onSubmit={handleLogin}>
      <h2 className="text-xl font-bold mb-4">Connexion</h2>
      <Input label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
      <Input label="Mot de passe" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
      {error && <div className="text-red-400 text-sm mt-2">{error}</div>}
      <Button type="submit" disabled={loading} className="w-full mt-4">Se connecter</Button>
      <div className="mt-3 text-sm text-gray-400">
        Pas de compte ?{" "}
        <button type="button" className="underline" onClick={goRegister}>Créer un compte</button>
      </div>
    </form>
  );
}

function RegisterForm({ onDone }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await api("register", { email, password });
      localStorage.setItem("jwt", JSON.stringify(res.token));
      // Récupérer le profil utilisateur
      try {
        const profile = await api("user-profile", {}, true);
        const session = { 
          email: profile.email || email, 
          id: profile.id,
          hasDeposit: false,
          balance: 0
        };
        onDone && onDone(session);
      } catch {
        // Si le profil échoue, utiliser les données de base
        onDone && onDone({ email, hasDeposit: false, balance: 0 });
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="max-w-xs mx-auto mt-10 p-6 bg-gray-900 rounded-2xl" onSubmit={handleRegister}>
      <h2 className="text-xl font-bold mb-4">Créer un compte</h2>
      <Input label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
      <Input label="Mot de passe" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
      {error && <div className="text-red-400 text-sm mt-2">{error}</div>}
      <Button type="submit" disabled={loading} className="w-full mt-4">S'inscrire</Button>
    </form>
  );
}

export default function CasinoDemo() {
  const [route, setRoute] = useState("home");
  const [session, _setSession] = useState(null);
  const [game, setGame] = useState(null);

  useEffect(() => {
    document.documentElement.classList.add("dark");
    document.body.classList.add("bg-black", "text-gray-100");
  }, []);
  useEffect(() => {
    const s = loadSession();
    if (s) {
      _setSession(s);
    } else {
      // Vérifier si on a un JWT mais pas de session
      const jwt = localStorage.getItem("jwt");
      if (jwt) {
        // Essayer de charger le profil
        api("user-profile", {}, true)
          .then(profile => {
            const session = {
              email: profile.email,
              id: profile.id,
              hasDeposit: false,
              balance: 0
            };
            _setSession(session);
            saveSession(session);
          })
          .catch(() => {
            // Si le token est invalide, le supprimer
            localStorage.removeItem("jwt");
          });
      }
    }
  }, []);

  function navigate(r) {
    setRoute(r);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function onLogout() {
    _setSession(null);
    saveSession(null);
    localStorage.removeItem("jwt");
    navigate("home");
  }

  function handlePlay(g) {
    if (!session) {
      navigate("login");
      return;
    }
    if (!session.hasDeposit) {
      setRoute("payment");
      setGame(g);
      return;
    }
    setGame(g);
    // Ici vous pouvez ajouter la logique pour lancer le jeu
    alert(`Lancement du jeu: ${g.title}`);
  }

  return (
    <div className="min-h-screen bg-black text-gray-100">
      <Header navigate={navigate} route={route} session={session} onLogout={onLogout} />

      {route === "home" && (
        <>
          <Hero onCta={() => navigate(session ? "casino" : "register")} />
          <GamesGrid onPlay={handlePlay} />
        </>
      )}

      {route === "casino" && <GamesGrid onPlay={handlePlay} />}
      {route === "promos" && <PromotionsPage navigate={navigate} session={session} />}
      {route === "dashboard" && <DashboardPage session={session} navigate={navigate} />}
      {route === "payment" && (
        <PaymentPage
          session={session}
          navigate={navigate}
          onBack={() => {
            if (game) {
              setRoute("casino");
            } else {
              setRoute(session ? "casino" : "home");
            }
            setGame(null);
          }}
          onPaid={() => {
            if (session) {
              // Mettre à jour la session pour indiquer qu'un dépôt a été fait
              const updatedSession = { ...session, hasDeposit: true };
              _setSession(updatedSession);
              saveSession(updatedSession);
            }
            if (game) {
              setRoute("casino");
            } else {
              setRoute(session ? "casino" : "home");
            }
            setGame(null);
          }}
        />
      )}
      {route === "login" && <LoginForm onDone={s => { _setSession(s); saveSession(s); navigate("home"); }} goRegister={() => navigate("register")} />}
      {route === "register" && <RegisterForm onDone={s => { _setSession(s); saveSession(s); navigate("home"); }} />}
    </div>
  );
}