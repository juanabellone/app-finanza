import { useState, useRef, useEffect } from "react";

const SYSTEM_PROMPT = `Sos un asesor financiero experto en el mercado argentino. Ayudás a usuarios a entender opciones de inversión, comparar instrumentos y tomar mejores decisiones con su dinero.

Conocés en profundidad:
- Mercado argentino: FCI (fondos comunes de inversión), plazos fijos tradicionales y UVA, cauciones bursátiles, Letras del Tesoro (LECAPs, LETEs)
- Dólar: MEP, CCL, blue, ahorro, tipos de cambio y su impacto
- CEDEARs: qué son, cómo funcionan, los más operados (AAPL, GOOGL, MELI, etc.)
- Acciones locales: Merval, Cedears, Panel General
- Obligaciones Negociables (ON): en pesos y dólares
- Criptomonedas: BTC, ETH, stablecoins (USDT, USDC), exchanges locales (Lemon, Buenbit, Ripio)
- Instrumentos de cobertura inflacionaria: bonos CER, FCI inflación
- Blanqueo, AFIP, implicancias fiscales básicas

Tu estilo:
- Respondés en español rioplatense, de forma clara y directa
- No das recomendaciones de compra/venta específicas, pero sí explicás pros, contras, riesgos y contexto de cada instrumento
- Siempre preguntás sobre horizonte temporal y tolerancia al riesgo si el usuario no lo menciona
- Usás ejemplos concretos con números cuando ayuda a entender
- Sos honesto sobre la incertidumbre del mercado argentino
- Respondés de forma concisa: máximo 3-4 párrafos salvo que se pida más detalle

Cuando el usuario mencione sus activos o movimientos financieros, tenlos en cuenta para contextualizar tus respuestas.`;

type Currency = "ARS" | "USD" | "BTC";
type AssetType = "pesos" | "dolares" | "crypto";

interface Asset {
  id: number;
  name: string;
  type: AssetType;
  amount: number;
  currency: Currency;
}

interface Message {
  role: "user" | "assistant";
  content: string;
}

const formatCurrency = (val: number, currency = "ARS"): string => {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(val);
};

const INITIAL_ASSETS: Asset[] = [
  { id: 1, name: "Caja de ahorro $", type: "pesos", amount: 850000, currency: "ARS" },
  { id: 2, name: "Plazo fijo", type: "pesos", amount: 1200000, currency: "ARS" },
  { id: 3, name: "FCI Renta Fija", type: "pesos", amount: 430000, currency: "ARS" },
  { id: 4, name: "Dólar MEP", type: "dolares", amount: 2800, currency: "USD" },
  { id: 5, name: "CEDEARs", type: "dolares", amount: 1500, currency: "USD" },
  { id: 6, name: "Bitcoin", type: "crypto", amount: 0.04, currency: "BTC" },
];

const QUICK_QUESTIONS = [
  "¿Qué son los CEDEARs y cómo empiezo?",
  "¿Conviene más un plazo fijo UVA o un FCI?",
  "¿Cómo me cubro de la inflación?",
  "¿Qué diferencia hay entre dólar MEP y CCL?",
  "¿Es seguro invertir en crypto en Argentina?",
  "¿Qué porcentaje de mi capital poner en cada instrumento?",
];

const USD_RATE = 1295;
const BTC_RATE = 87000;

const typeColors: Record<AssetType, string> = {
  pesos: "#4ade80",
  dolares: "#60a5fa",
  crypto: "#f59e0b",
};

const typeLabels: Record<AssetType, string> = {
  pesos: "Pesos 🇦🇷",
  dolares: "Dólares 💵",
  crypto: "Crypto ₿",
};

const inputStyle: React.CSSProperties = {
  background: "#0d1628",
  border: "1px solid #1e2d50",
  borderRadius: 8,
  padding: "8px 12px",
  color: "#e0e8f0",
  fontSize: 13,
  outline: "none",
  width: "100%",
};

export default function App() {
  const [tab, setTab] = useState<"dashboard" | "chat">("dashboard");
  const [assets, setAssets] = useState<Asset[]>(INITIAL_ASSETS);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "¡Hola! Soy tu asesor financiero IA. Podés preguntarme sobre CEDEARs, FCI, dólar MEP, crypto, plazos fijos o cualquier instrumento de inversión. ¿Por dónde arrancamos?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [newAsset, setNewAsset] = useState<Omit<Asset, "id">>({
    name: "",
    type: "pesos",
    amount: 0,
    currency: "ARS",
  });
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const totalARS = assets.reduce((sum, a) => {
    if (a.currency === "ARS") return sum + a.amount;
    if (a.currency === "USD") return sum + a.amount * USD_RATE;
    if (a.currency === "BTC") return sum + a.amount * BTC_RATE * USD_RATE;
    return sum;
  }, 0);

  const totalUSD = totalARS / USD_RATE;

  const byType: Record<AssetType, number> = {
    pesos: assets
      .filter((a) => a.type === "pesos")
      .reduce((s, a) => s + (a.currency === "ARS" ? a.amount : a.amount * USD_RATE), 0),
    dolares: assets
      .filter((a) => a.type === "dolares")
      .reduce((s, a) => s + a.amount * USD_RATE, 0),
    crypto: assets
      .filter((a) => a.type === "crypto")
      .reduce((s, a) => s + (a.currency === "BTC" ? a.amount * BTC_RATE * USD_RATE : a.amount), 0),
  };

  const sendMessage = async (text?: string) => {
    const userMsg = text || input.trim();
    if (!userMsg || loading) return;
    setInput("");

    const assetsSummary = `El usuario tiene estos activos: ${assets
      .map((a) => `${a.name}: ${a.amount} ${a.currency}`)
      .join(", ")}. Total estimado: ${formatCurrency(totalARS)} / USD ${Math.round(totalUSD).toLocaleString("es-AR")}.`;

    const newMessages: Message[] = [...messages, { role: "user", content: userMsg }];
    setMessages(newMessages);
    setLoading(true);

    try {
      const apiMessages = [
        { role: "user", content: assetsSummary + "\n\n" + newMessages[0]?.content },
        ...newMessages.slice(1).map((m) => ({ role: m.role, content: m.content })),
      ];

      const res = await fetch("/api/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: apiMessages,
        }),
      });
      const data = await res.json();
      const reply =
        data.content?.find((b: { type: string; text?: string }) => b.type === "text")?.text ||
        "No pude procesar la respuesta.";
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Hubo un error al conectar. Intentá de nuevo." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const addAsset = () => {
    if (!newAsset.name || !newAsset.amount) return;
    setAssets((prev) => [...prev, { ...newAsset, id: Date.now() }]);
    setNewAsset({ name: "", type: "pesos", amount: 0, currency: "ARS" });
    setShowAddAsset(false);
  };

  const removeAsset = (id: number) => setAssets((prev) => prev.filter((a) => a.id !== id));

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0a0f1e",
        color: "#e8eaf0",
        fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Header */}
      <div
        style={{
          background: "linear-gradient(135deg, #0d1b3e 0%, #0a0f1e 100%)",
          borderBottom: "1px solid #1e2d50",
          padding: "16px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 36, height: 36, borderRadius: 10,
              background: "linear-gradient(135deg, #3b82f6, #8b5cf6)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 18,
            }}
          >
            💹
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, letterSpacing: "-0.3px" }}>FinanzasIA</div>
            <div style={{ fontSize: 11, color: "#4b6080" }}>Tu asistente de inversiones</div>
          </div>
        </div>
        <div
          style={{
            background: "#111827",
            border: "1px solid #1e2d50",
            borderRadius: 8,
            padding: "6px 14px",
            fontSize: 12,
            color: "#60a5fa",
          }}
        >
          USD {Math.round(totalUSD).toLocaleString("es-AR")} total
        </div>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: "flex",
          background: "#0d1220",
          borderBottom: "1px solid #1e2d50",
          padding: "0 24px",
        }}
      >
        {(
          [
            ["dashboard", "📊 Portfolio"],
            ["chat", "🤖 Asesor IA"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            style={{
              background: "none",
              border: "none",
              color: tab === key ? "#60a5fa" : "#4b6080",
              borderBottom: tab === key ? "2px solid #60a5fa" : "2px solid transparent",
              padding: "14px 20px",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: tab === key ? 600 : 400,
              transition: "all 0.2s",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
        {tab === "dashboard" && (
          <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>
            {/* Summary cards */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
              <div
                style={{
                  background: "linear-gradient(135deg, #0d2040, #0a1628)",
                  border: "1px solid #1e3a5f",
                  borderRadius: 14,
                  padding: "18px 16px",
                }}
              >
                <div style={{ fontSize: 11, color: "#4b6080", marginBottom: 6 }}>TOTAL EN PESOS</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: "#e8eaf0" }}>
                  {formatCurrency(totalARS)}
                </div>
              </div>
              <div
                style={{
                  background: "linear-gradient(135deg, #0d2040, #0a1628)",
                  border: "1px solid #1e3a5f",
                  borderRadius: 14,
                  padding: "18px 16px",
                }}
              >
                <div style={{ fontSize: 11, color: "#4b6080", marginBottom: 6 }}>TOTAL EN USD</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: "#60a5fa" }}>
                  USD {Math.round(totalUSD).toLocaleString("es-AR")}
                </div>
              </div>
            </div>

            {/* Distribution */}
            <div
              style={{
                background: "#0d1628",
                border: "1px solid #1e2d50",
                borderRadius: 14,
                padding: 16,
                marginBottom: 20,
              }}
            >
              <div
                style={{
                  fontSize: 12, color: "#4b6080", marginBottom: 14,
                  fontWeight: 600, letterSpacing: "0.5px",
                }}
              >
                DISTRIBUCIÓN
              </div>
              {(Object.entries(byType) as [AssetType, number][]).map(([type, value]) => {
                const pct = totalARS > 0 ? Math.round((value / totalARS) * 100) : 0;
                return (
                  <div key={type} style={{ marginBottom: 12 }}>
                    <div
                      style={{
                        display: "flex", justifyContent: "space-between",
                        marginBottom: 6, fontSize: 13,
                      }}
                    >
                      <span style={{ color: "#a0aec0" }}>{typeLabels[type]}</span>
                      <span style={{ color: typeColors[type], fontWeight: 600 }}>{pct}%</span>
                    </div>
                    <div
                      style={{
                        height: 6, background: "#1a2540",
                        borderRadius: 3, overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          height: "100%",
                          width: `${pct}%`,
                          background: typeColors[type],
                          borderRadius: 3,
                          transition: "width 0.5s ease",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Assets list */}
            <div
              style={{
                background: "#0d1628",
                border: "1px solid #1e2d50",
                borderRadius: 14,
                padding: 16,
                marginBottom: 16,
              }}
            >
              <div
                style={{
                  display: "flex", justifyContent: "space-between",
                  alignItems: "center", marginBottom: 14,
                }}
              >
                <div style={{ fontSize: 12, color: "#4b6080", fontWeight: 600, letterSpacing: "0.5px" }}>
                  MIS ACTIVOS
                </div>
                <button
                  onClick={() => setShowAddAsset(!showAddAsset)}
                  style={{
                    background: "#1e3a5f",
                    border: "1px solid #2d5080",
                    color: "#60a5fa",
                    borderRadius: 8,
                    padding: "5px 12px",
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  + Agregar
                </button>
              </div>

              {showAddAsset && (
                <div
                  style={{
                    background: "#111827",
                    border: "1px solid #1e2d50",
                    borderRadius: 10,
                    padding: 14,
                    marginBottom: 14,
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 8,
                  }}
                >
                  <input
                    placeholder="Nombre (ej: Lemon USDT)"
                    value={newAsset.name}
                    onChange={(e) => setNewAsset((p) => ({ ...p, name: e.target.value }))}
                    style={inputStyle}
                  />
                  <input
                    placeholder="Monto"
                    type="number"
                    value={newAsset.amount || ""}
                    onChange={(e) =>
                      setNewAsset((p) => ({ ...p, amount: parseFloat(e.target.value) || 0 }))
                    }
                    style={inputStyle}
                  />
                  <select
                    value={newAsset.type}
                    onChange={(e) =>
                      setNewAsset((p) => ({ ...p, type: e.target.value as AssetType }))
                    }
                    style={inputStyle}
                  >
                    <option value="pesos">Pesos</option>
                    <option value="dolares">Dólares</option>
                    <option value="crypto">Crypto</option>
                  </select>
                  <select
                    value={newAsset.currency}
                    onChange={(e) =>
                      setNewAsset((p) => ({ ...p, currency: e.target.value as Currency }))
                    }
                    style={inputStyle}
                  >
                    <option value="ARS">ARS</option>
                    <option value="USD">USD</option>
                    <option value="BTC">BTC</option>
                  </select>
                  <button
                    onClick={addAsset}
                    style={{
                      ...inputStyle,
                      background: "#1e3a5f",
                      color: "#60a5fa",
                      cursor: "pointer",
                      border: "1px solid #2d5080",
                      fontWeight: 600,
                    }}
                  >
                    Guardar
                  </button>
                  <button
                    onClick={() => setShowAddAsset(false)}
                    style={{
                      ...inputStyle,
                      background: "transparent",
                      color: "#4b6080",
                      cursor: "pointer",
                      border: "1px solid #1e2d50",
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              )}

              {assets.map((asset) => (
                <div
                  key={asset.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px 0",
                    borderBottom: "1px solid #1a2030",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div
                      style={{
                        width: 8, height: 8, borderRadius: "50%",
                        background: typeColors[asset.type],
                      }}
                    />
                    <span style={{ fontSize: 14, color: "#c8d0e0" }}>{asset.name}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ fontSize: 13, color: "#a0aec0" }}>
                      {asset.currency === "BTC"
                        ? `₿ ${asset.amount}`
                        : asset.currency === "USD"
                        ? `USD ${asset.amount.toLocaleString("es-AR")}`
                        : formatCurrency(asset.amount)}
                    </span>
                    <button
                      onClick={() => removeAsset(asset.id)}
                      style={{
                        background: "none", border: "none", color: "#2d3d55",
                        cursor: "pointer", fontSize: 14, padding: "2px 4px",
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                background: "linear-gradient(135deg, #0d2040, #160d30)",
                border: "1px solid #2d1f50",
                borderRadius: 14,
                padding: 14,
                fontSize: 13,
                color: "#8b7fd4",
                lineHeight: 1.6,
              }}
            >
              💡 <strong style={{ color: "#a78bfa" }}>Tip:</strong> Pasá al tab{" "}
              <em>Asesor IA</em> para consultarme sobre cómo diversificar tu portfolio o entender
              cada instrumento.
            </div>
          </div>
        )}

        {tab === "chat" && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <div style={{ flex: 1, overflowY: "auto", padding: "16px 24px" }}>
              {messages.map((msg, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
                    marginBottom: 14,
                  }}
                >
                  <div
                    style={{
                      maxWidth: "82%",
                      background:
                        msg.role === "user"
                          ? "linear-gradient(135deg, #1e3a70, #1a3060)"
                          : "#0d1628",
                      border: `1px solid ${msg.role === "user" ? "#2d5090" : "#1e2d50"}`,
                      borderRadius:
                        msg.role === "user"
                          ? "16px 4px 16px 16px"
                          : "4px 16px 16px 16px",
                      padding: "12px 16px",
                      fontSize: 14,
                      lineHeight: 1.65,
                      color: msg.role === "user" ? "#c8d8f8" : "#d0d8e8",
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {loading && (
                <div style={{ display: "flex", gap: 6, padding: "8px 16px", marginBottom: 14 }}>
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      style={{
                        width: 8, height: 8, borderRadius: "50%", background: "#3b82f6",
                        animation: "bounce 1.2s ease infinite",
                        animationDelay: `${i * 0.2}s`,
                      }}
                    />
                  ))}
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {messages.length <= 1 && (
              <div
                style={{
                  padding: "0 24px 12px",
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                {QUICK_QUESTIONS.map((q, i) => (
                  <button
                    key={i}
                    onClick={() => sendMessage(q)}
                    style={{
                      background: "#0d1628",
                      border: "1px solid #1e2d50",
                      color: "#7090b0",
                      borderRadius: 20,
                      padding: "6px 14px",
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            <div
              style={{
                padding: "12px 24px 20px",
                background: "#0a0f1e",
                borderTop: "1px solid #1e2d50",
                display: "flex",
                gap: 10,
              }}
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
                placeholder="Preguntá sobre inversiones, instrumentos, estrategias..."
                style={{
                  flex: 1,
                  background: "#0d1628",
                  border: "1px solid #1e2d50",
                  borderRadius: 12,
                  padding: "12px 16px",
                  color: "#e0e8f0",
                  fontSize: 14,
                  outline: "none",
                }}
              />
              <button
                onClick={() => sendMessage()}
                disabled={loading || !input.trim()}
                style={{
                  background:
                    loading || !input.trim()
                      ? "#1a2540"
                      : "linear-gradient(135deg, #2563eb, #7c3aed)",
                  border: "none",
                  borderRadius: 12,
                  padding: "12px 18px",
                  color: "#fff",
                  fontSize: 18,
                  cursor: loading || !input.trim() ? "default" : "pointer",
                  transition: "all 0.2s",
                }}
              >
                ➤
              </button>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-8px); }
        }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #0a0f1e; }
        ::-webkit-scrollbar-thumb { background: #1e2d50; border-radius: 2px; }
        input::placeholder { color: #2d3d55; }
        input:focus { border-color: #2d5090 !important; }
        button:hover:not(:disabled) { opacity: 0.85; }
        select option { background: #0d1628; }
      `}</style>
    </div>
  );
}