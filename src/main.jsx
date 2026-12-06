
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import {
  Bot, Plus, Send, Sun, Moon, Menu, X, Sparkles,
  MessageSquare, Trash2, Globe2, LogOut, Mic, MicOff,
  Volume2, VolumeX
} from "lucide-react";
import "../styles.css";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase = SUPABASE_URL && SUPABASE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

// Keep your existing backend address.
const API_URL = "https://manish-ai.onrender.com";

const WELCOME =
  "Hi! I'm AETHERON AI. 👋 Ask me anything, and let's figure it out together!";

const starterPrompts = [
  {
    icon: "✦",
    title: "Explain a concept",
    text: "Explain a difficult science concept in simple words."
  },
  {
    icon: "⌘",
    title: "Help me code",
    text: "Teach me the basics of Python with a small example."
  },
  {
    icon: "∑",
    title: "Solve a problem",
    text: "Help me solve a maths problem step by step."
  },
  {
    icon: "文",
    title: "Speak Tamil",
    text: "வணக்கம்! உங்களைப் பற்றி அறிமுகப்படுத்துங்கள்."
  }
];

function newChat() {
  return {
    id: crypto.randomUUID(),
    title: "New chat",
    messages: [
      { role: "assistant", content: WELCOME }
    ]
  };
}

function FormattedMessage({ content }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkMath]}
      rehypePlugins={[rehypeKatex]}
    >
      {content || ""}
    </ReactMarkdown>
  );
}

function App() {
  // Authentication
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  // Chat
  const [chats, setChats] = useState([newChat()]);
  const [activeId, setActiveId] = useState(null);
  const [chatsLoaded, setChatsLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // Interface
  const [dark, setDark] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState("");

  // Subscription
  const [showPricing, setShowPricing] = useState(false);
  const [subscriptionPlan, setSubscriptionPlan] = useState("free");
  const [subscriptionLoading, setSubscriptionLoading] = useState(false);

  // Voice
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceLanguage, setVoiceLanguage] = useState("en-IN");
  const [voiceNotice, setVoiceNotice] = useState("");

  const recognitionRef = useRef(null);
const voiceTranscriptRef = useRef("");
const bottomRef = useRef(null);
const textareaRef = useRef(null);
  const activeChat =
    chats.find(chat => chat.id === activeId) || chats[0];

  const activeChatId = activeChat?.id;

  const storageKey = user
    ? "manish-chats-" + user.id
    : null;

  // -----------------------------------------
  // SUPABASE AUTHENTICATION
  // -----------------------------------------

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;

      if (error) {
        setAuthNotice(error.message);
      }

      setSession(data?.session || null);
      setUser(data?.session?.user || null);
      setAuthLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        if (!mounted) return;

        setSession(newSession);
        setUser(newSession?.user || null);
      }
    );

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // -----------------------------------------
  // LOAD SUBSCRIPTION
  // -----------------------------------------

  useEffect(() => {
    let cancelled = false;

    async function loadSubscription() {
      if (!user || !supabase) {
        setSubscriptionPlan("free");
        setSubscriptionLoading(false);
        return;
      }

      setSubscriptionLoading(true);

      try {
        const { data, error } = await supabase
          .from("user_subscriptions")
          .select("plan, status")
          .eq("user_id", user.id)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          if (!cancelled) {
            setSubscriptionPlan(
              data.status === "active"
                ? data.plan
                : "free"
            );
          }
        } else {
          const { data: created, error: insertError } =
            await supabase
              .from("user_subscriptions")
              .insert({
                user_id: user.id,
                plan: "free",
                status: "active"
              })
              .select("plan, status")
              .single();

          if (insertError) throw insertError;

          if (!cancelled) {
            setSubscriptionPlan(
              created.status === "active"
                ? created.plan
                : "free"
            );
          }
        }
      } catch (error) {
        if (!cancelled) {
          setSubscriptionPlan("free");
          setNotice(
            "Could not load your subscription: " +
            (error.message || "Check your Supabase table and policies.")
          );
        }
      } finally {
        if (!cancelled) {
          setSubscriptionLoading(false);
        }
      }
    }

    loadSubscription();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // -----------------------------------------
  // LOAD CHAT HISTORY
  // -----------------------------------------

  useEffect(() => {
    if (!user || !storageKey) {
      setChatsLoaded(false);
      return;
    }

    setChatsLoaded(false);

    try {
      const saved = JSON.parse(
        localStorage.getItem(storageKey) || "[]"
      );

      const loaded =
        Array.isArray(saved) && saved.length
          ? saved
          : [newChat()];

      setChats(loaded);
      setActiveId(loaded[0].id);
    } catch {
      const chat = newChat();
      setChats([chat]);
      setActiveId(chat.id);
    }

    setChatsLoaded(true);
  }, [user?.id]);

  // -----------------------------------------
  // SAVE CHAT HISTORY
  // -----------------------------------------

  useEffect(() => {
    if (!user || !storageKey || !chatsLoaded) return;

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(chats)
      );
    } catch (error) {
      console.error("Could not save chat history:", error);
      setNotice("Could not save chat history in this browser.");
    }
  }, [chats, user?.id, chatsLoaded]);

  // -----------------------------------------
  // AUTO SCROLL
  // -----------------------------------------

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [activeChat?.messages, loading]);

  // -----------------------------------------
  // LOGIN AND SIGNUP
  // -----------------------------------------

  async function handleAuth(event) {
    event.preventDefault();

    if (!supabase) {
      setAuthNotice(
        "Supabase settings are missing. Check your GitHub Actions variables."
      );
      return;
    }

    setAuthBusy(true);
    setAuthNotice("");

    try {
      if (authMode === "signup") {
        if (!authName.trim()) {
          throw new Error("Please enter your name.");
        }

        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
          options: {
            data: {
              full_name: authName.trim()
            }
          }
        });

        if (error) throw error;

        if (data.session) {
          setSession(data.session);
          setUser(data.user);
        } else {
          setAuthNotice(
            "Account created! Check your email and confirm your address, then log in."
          );
          setAuthMode("login");
        }
      } else {
        const { data, error } =
          await supabase.auth.signInWithPassword({
            email: authEmail.trim(),
            password: authPassword
          });

        if (error) throw error;

        setSession(data.session);
        setUser(data.user);
        setAuthNotice("");
      }
    } catch (error) {
      setAuthNotice(
        error.message || "Authentication failed."
      );
    } finally {
      setAuthBusy(false);
    }
  }

  // -----------------------------------------
  // LOGOUT
  // -----------------------------------------

  async function handleLogout() {
    if (!supabase) return;

    stopSpeaking();

    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    const { error } = await supabase.auth.signOut();

    if (error) {
      setNotice(error.message);
      return;
    }

    setUser(null);
    setSession(null);
    setChats([newChat()]);
    setActiveId(null);
    setInput("");
    setNotice("");
    setAuthNotice("You have signed out.");
  }

  // -----------------------------------------
  // CHAT MANAGEMENT
  // -----------------------------------------

  function updateChat(chatId, updater) {
    setChats(previous =>
      previous.map(chat =>
        chat.id === chatId
          ? updater(chat)
          : chat
      )
    );
  }

  function startNewChat() {
    const chat = newChat();

    setChats(previous => [
      chat,
      ...previous
    ]);

    setActiveId(chat.id);
    setInput("");
    setSidebarOpen(false);
    setNotice("");
    stopSpeaking();
  }

  function removeChat(chatId, event) {
    event.stopPropagation();

    const remaining = chats.filter(
      chat => chat.id !== chatId
    );

    const next = remaining.length
      ? remaining
      : [newChat()];

    setChats(next);

    if (activeId === chatId) {
      setActiveId(next[0].id);
    }
  }

  // -----------------------------------------
  // AI VOICE OUTPUT
  // -----------------------------------------

  function speakText(text) {
    if (
      !voiceEnabled ||
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined" ||
      !text
    ) {
      return;
    }

    window.speechSynthesis.cancel();

    const plainText = String(text)
      .replace(/```[\s\S]*?```/g, " Code omitted. ")
      .replace(/`/g, "")
      .replace(/\$\$?[^$]*\$\$?/g, " mathematical expression ")
      .replace(/[#*_>]/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/\s+/g, " ")
      .trim();

    if (!plainText) return;

    const utterance =
      new SpeechSynthesisUtterance(plainText);

    const voices =
      window.speechSynthesis.getVoices();

    const isTamil =
      /[\u0B80-\u0BFF]/.test(plainText);

    const preferredVoice = voices.find(voice =>
      isTamil
        ? voice.lang.toLowerCase().startsWith("ta")
        : voice.lang.toLowerCase().startsWith("en")
    );

    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.lang =
      preferredVoice?.lang ||
      (isTamil ? "ta-IN" : "en-IN");

    utterance.rate = 1;
    utterance.pitch = 1;

    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  // -----------------------------------------
  // VOICE INPUT: ENGLISH / TAMIL
  // -----------------------------------------

  function toggleVoiceLanguage() {
    setVoiceLanguage(current =>
      current === "en-IN" ? "ta-IN" : "en-IN"
    );

    setVoiceNotice(
      voiceLanguage === "en-IN"
        ? "Tamil voice input selected."
        : "English voice input selected."
    );
  }

  
function toggleListening() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    setVoiceNotice(
      "Speech recognition is not supported. Try Chrome or Edge."
    );
    return;
  }

  if (isListening) {
    recognitionRef.current?.stop();
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = voiceLanguage;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognitionRef.current = recognition;
  voiceTranscriptRef.current = "";

  recognition.onstart = () => {
    setIsListening(true);
    setVoiceNotice(
      voiceLanguage === "ta-IN"
        ? "கேட்கிறது... இப்போது பேசுங்கள்."
        : "Listening... Speak now."
    );
  };

  recognition.onresult = event => {
    let finalText = "";
    let interimText = "";

    for (let i = 0; i < event.results.length; i++) {
      const result = event.results[i];
      const transcript = result[0].transcript;

      if (result.isFinal) {
        finalText += transcript + " ";
      } else {
        interimText += transcript;
      }
    }

    voiceTranscriptRef.current = finalText.trim();
    setInput((finalText + interimText).trim());
  };

  recognition.onerror = event => {
    setVoiceNotice(
      event.error === "not-allowed"
        ? "Microphone permission was blocked. Allow microphone access."
        : "Voice input error: " + event.error
    );
    setIsListening(false);
  };

  recognition.onend = () => {
    setIsListening(false);

    const transcript = voiceTranscriptRef.current.trim();
    voiceTranscriptRef.current = "";

    if (transcript) {
      setVoiceNotice("Sending your voice message...");
      sendMessage(transcript);
    } else {
      setVoiceNotice("No speech detected. Please try again.");
    }

    textareaRef.current?.focus();
  };

  try {
    recognition.start();
  } catch {
    setIsListening(false);
    setVoiceNotice("Could not start the microphone. Please try again.");
  }
}

  // -----------------------------------------
  // CLEAN UP VOICE
  // -----------------------------------------

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // -----------------------------------------
  // SEND MESSAGE TO GROQ BACKEND
  // -----------------------------------------

  async function sendMessage(value = input) {
    const content = value.trim();

    if (
      !content ||
      loading ||
      !activeChat ||
      !session?.access_token
    ) {
      return;
    }

    const chatId = activeChat.id;

    setInput("");
    setNotice("");

    const nextMessages = [
      ...activeChat.messages,
      {
        role: "user",
        content
      }
    ];

    updateChat(chatId, chat => ({
      ...chat,
      title:
        chat.messages.length <= 1
          ? content.slice(0, 32)
          : chat.title,
      messages: nextMessages
    }));

    setLoading(true);

    try {
      const response = await fetch(
        API_URL + "/api/chat",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization":
              "Bearer " + session.access_token
          },
          body: JSON.stringify({
            messages: nextMessages
              .filter(message =>
                message.role === "user" ||
                (
                  message.role === "assistant" &&
                  message.content !== WELCOME
                )
              )
              .slice(-30)
          })
        }
      );

      const data = await response.json();

      if (response.status === 401) {
        throw new Error(
          "Your login session may have expired. Please log in again."
        );
      }

      if (!response.ok) {
        throw new Error(
          data.error || "Something went wrong."
        );
      }

      if (
        typeof data.reply !== "string" ||
        !data.reply.trim()
      ) {
        throw new Error(
          "The AI server returned an empty response."
        );
      }

      updateChat(chatId, chat => ({
        ...chat,
        messages: [
          ...chat.messages,
          {
            role: "assistant",
            content: data.reply
          }
        ]
      }));

      speakText(data.reply);
    } catch (error) {
      setNotice(
        error.message ||
        "Could not connect to AETHERON AI."
      );
    } finally {
      setLoading(false);
      textareaRef.current?.focus();
    }
  }

  // -----------------------------------------
  // USER DISPLAY NAME
  // -----------------------------------------

  const displayName =
    user?.user_metadata?.full_name ||
    user?.email ||
    "AETHERON AI user";

  // -----------------------------------------
  // AUTH LOADING SCREEN
  // -----------------------------------------

  if (authLoading) {
    return (
      <div className="app dark" style={centerStyle}>
        <Bot size={38} />
        <p>Loading AETHERON AI...</p>
      </div>
    );
  }

  // -----------------------------------------
  // LOGIN / SIGNUP SCREEN
  // -----------------------------------------

  if (!user) {
    return (
      <div className="app dark" style={authPageStyle}>
        <div style={authCardStyle}>
          <div style={authLogoStyle}>
            <Bot size={30} />
          </div>

          <h1 style={{ marginBottom: 6 }}>
            AETHERON{" "}
            <span style={{ color: "#a78bfa" }}>
              AI
            </span>
          </h1>

          <p style={{ color: "#a1a1aa", marginTop: 0 }}>
            Intelligence Beyond Limits
          </p>

          <h2 style={{ marginTop: 28 }}>
            {authMode === "signup"
              ? "Create your account"
              : "Welcome back"}
          </h2>

          <p style={{
            color: "#a1a1aa",
            fontSize: 14
          }}>
            {authMode === "signup"
              ? "Sign up to start using AETHERON AI."
              : "Log in to continue your conversations."}
          </p>

          <form onSubmit={handleAuth}>
            {authMode === "signup" && (
              <input
                style={authInputStyle}
                type="text"
                placeholder="Your name"
                value={authName}
                onChange={event =>
                  setAuthName(event.target.value)
                }
                required
              />
            )}

            <input
              style={authInputStyle}
              type="email"
              placeholder="Email address"
              value={authEmail}
              onChange={event =>
                setAuthEmail(event.target.value)
              }
              autoComplete="email"
              required
            />

            <input
              style={authInputStyle}
              type="password"
              placeholder="Password (at least 6 characters)"
              value={authPassword}
              onChange={event =>
                setAuthPassword(event.target.value)
              }
              autoComplete={
                authMode === "signup"
                  ? "new-password"
                  : "current-password"
              }
              minLength={6}
              required
            />

            <button
              type="submit"
              disabled={authBusy}
              style={authButtonStyle}
            >
              {authBusy
                ? "Please wait..."
                : authMode === "signup"
                  ? "Create account"
                  : "Log in"}
            </button>
          </form>

          {authNotice && (
            <p style={authNoticeStyle}>
              {authNotice}
            </p>
          )}

          <p style={{
            color: "#a1a1aa",
            fontSize: 14,
            marginTop: 22
          }}>
            {authMode === "signup"
              ? "Already have an account? "
              : "Don't have an account? "}

            <button
              type="button"
              onClick={() => {
                setAuthMode(
                  authMode === "signup"
                    ? "login"
                    : "signup"
                );
                setAuthNotice("");
              }}
              style={switchButtonStyle}
            >
              {authMode === "signup"
                ? "Log in"
                : "Sign up"}
            </button>
          </p>

          <p style={{
            color: "#71717a",
            fontSize: 12,
            marginTop: 24
          }}>
            Your account is protected by Supabase authentication.
          </p>
        </div>
      </div>
    );
  }

  // -----------------------------------------
  // MAIN AETHERON APPLICATION
  // -----------------------------------------

  return (
    <div className={"app " + (dark ? "dark" : "light")}>

      {/* PRICING MODAL */}

      {showPricing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="AETHERON subscription plans"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(5, 7, 15, 0.82)",
            backdropFilter: "blur(8px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 18,
            overflowY: "auto"
          }}
        >
          <div style={{
            width: "100%",
            maxWidth: 1040,
            maxHeight: "92vh",
            overflowY: "auto",
            background: dark ? "#151722" : "#ffffff",
            color: dark ? "#f5f5f7" : "#171923",
            border:
              "1px solid " +
              (dark ? "#343849" : "#e4e5eb"),
            borderRadius: 22,
            padding: 24,
            boxSizing: "border-box"
          }}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12
            }}>
              <div>
                <div style={{
                  color: "#a78bfa",
                  fontSize: 12,
                  fontWeight: 800,
                  letterSpacing: 2
                }}>
                  AETHERON MEMBERSHIP
                </div>

                <h2 style={{
                  margin: "8px 0 5px",
                  fontSize: 28
                }}>
                  Choose your plan
                </h2>

                <p style={{
                  margin: 0,
                  opacity: 0.7,
                  fontSize: 14
                }}>
                  Start free and upgrade when you need more.

                  <span style={{
                    display: "block",
                    marginTop: 7,
                    color: "#8ccead",
                    fontWeight: 700
                  }}>
                    Current plan:{" "}
                    {subscriptionLoading
                      ? "Loading..."
                      : subscriptionPlan.toUpperCase()}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowPricing(false)}
                aria-label="Close pricing"
                style={{
                  border: 0,
                  borderRadius: 10,
                  padding: 10,
                  cursor: "pointer",
                  background: dark ? "#292d3b" : "#f0f0f5",
                  color: "inherit"
                }}
              >
                <X size={19} />
              </button>
            </div>

            <div style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 14,
              marginTop: 24
            }}>
              {[
                {
                  name: "Free",
                  price: "₹0",
                  description: "For trying AETHERON",
                  features: [
                    "Basic AI chat",
                    "Standard response access",
                    "Basic chat history"
                  ],
                  action:
                    subscriptionPlan === "free"
                      ? "Your current plan"
                      : "Available plan",
                  featured: false
                },
                {
                  name: "Pro",
                  price: "₹199",
                  description: "For everyday learning and coding",
                  features: [
                    "Higher AI usage allowance",
                    "Longer chat history",
                    "File analysis (when enabled)",
                    "Priority feature access"
                  ],
                  action: "Coming in a later step",
                  featured: true
                },
                {
                  name: "Ultra",
                  price: "₹399",
                  description: "For advanced AI workflows",
                  features: [
                    "Higher usage allowance than Pro",
                    "Advanced AI tools (when enabled)",
                    "Web search (when enabled)",
                    "All Pro features"
                  ],
                  action: "Coming in a later step",
                  featured: false
                }
              ].map(plan => (
                <div
                  key={plan.name}
                  style={{
                    border: plan.featured
                      ? "1px solid #9b7cff"
                      : "1px solid " +
                        (dark ? "#363b4c" : "#e3e4eb"),
                    background: plan.featured
                      ? (dark ? "#211d35" : "#f6f2ff")
                      : (dark ? "#1b1f2b" : "#fafafd"),
                    borderRadius: 17,
                    padding: 19,
                    display: "flex",
                    flexDirection: "column",
                    minHeight: 300,
                    boxSizing: "border-box"
                  }}
                >
                  {plan.featured && (
                    <div style={{
                      color: "#b9a4ff",
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: 1,
                      marginBottom: 8
                    }}>
                      POPULAR
                    </div>
                  )}

                  <h3 style={{
                    margin: "0 0 5px",
                    fontSize: 20
                  }}>
                    {plan.name}
                  </h3>

                  <p style={{
                    margin: 0,
                    opacity: 0.7,
                    fontSize: 13
                  }}>
                    {plan.description}
                  </p>

                  <div style={{
                    margin: "18px 0",
                    fontSize: 32,
                    fontWeight: 800
                  }}>
                    {plan.price}

                    <span style={{
                      fontSize: 13,
                      fontWeight: 500,
                      opacity: 0.65
                    }}>
                      /month
                    </span>
                  </div>

                  <div style={{
                    display: "grid",
                    gap: 11,
                    marginBottom: 20,
                    fontSize: 13
                  }}>
                    {plan.features.map(feature => (
                      <div
                        key={feature}
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "flex-start"
                        }}
                      >
                        <span style={{ color: "#8ccead" }}>
                          ✓
                        </span>
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled
                    title="Subscription activation is not enabled yet."
                    style={{
                      marginTop: "auto",
                      width: "100%",
                      border: 0,
                      borderRadius: 10,
                      padding: "12px 10px",
                      fontWeight: 700,
                      fontSize: 13,
                      background: plan.featured
                        ? "#8060e8"
                        : (dark ? "#303546" : "#e9e9f0"),
                      color: plan.featured ? "#fff" : "inherit",
                      opacity: 0.78,
                      cursor: "not-allowed"
                    }}
                  >
                    {plan.action}
                  </button>
                </div>
              ))}
            </div>

            <p style={{
              margin: "18px 0 0",
              fontSize: 12,
              lineHeight: 1.5,
              opacity: 0.62
            }}>
              Preview only: no payment is collected and no
              subscription is activated yet. Features and
              usage limits will be connected securely later.
            </p>
          </div>
        </div>
      )}

      {/* MOBILE SIDEBAR BACKGROUND */}

      {sidebarOpen && (
        <button
          className="mobile-scrim"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={
          "sidebar " +
          (sidebarOpen ? "sidebar-open" : "")
        }
      >
        <div className="brand-row">
          <div className="brand-icon">
            <Bot size={21} />
          </div>

          <div>
            <div className="brand-name">
              AETHERON <span>AI</span>
            </div>

            <div className="brand-caption">
              Intelligence Beyond Limits
            </div>
          </div>

          <button
            className="icon-btn mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <button
          className="new-chat"
          onClick={startNewChat}
        >
          <Plus size={17} />
          New chat
          <span>⌘ K</span>
        </button>

        <div className="side-label">
          RECENT CHATS
        </div>

        <div className="chat-list">
          {chats.map(chat => (
            <button
              key={chat.id}
              className={
                "history-item " +
                (chat.id === activeId ? "selected" : "")
              }
              onClick={() => {
                setActiveId(chat.id);
                setSidebarOpen(false);
                stopSpeaking();
              }}
            >
              <MessageSquare size={16} />

              <span>{chat.title}</span>

              <span
                className="delete-chat"
                role="button"
                tabIndex={0}
                aria-label="Delete chat"
                onClick={event =>
                  removeChat(chat.id, event)
                }
                onKeyDown={event => {
                  if (
                    event.key === "Enter" ||
                    event.key === " "
                  ) {
                    event.preventDefault();
                    removeChat(chat.id, event);
                  }
                }}
              >
                <Trash2 size={14} />
              </span>
            </button>
          ))}
        </div>

        <div className="sidebar-bottom">
          <div className="profile-avatar">
            {displayName.charAt(0).toUpperCase()}
          </div>

          <div className="profile-info">
            <strong>{displayName}</strong>

            <span>
              {subscriptionLoading
                ? "Loading plan..."
                : subscriptionPlan.charAt(0).toUpperCase() +
                  subscriptionPlan.slice(1) +
                  " plan"}
            </span>
          </div>

          <button
            className="icon-btn"
            onClick={handleLogout}
            aria-label="Log out"
            title="Log out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      {/* MAIN APP */}

      <main className="main">
        <header className="topbar">
          <div className="top-left">
            <button
              className="icon-btn menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>

            <div className="mobile-brand">
              <div className="brand-icon">
                <Bot size={18} />
              </div>

              <strong>
                AETHERON <span>AI</span>
              </strong>
            </div>

            <div className="model-chip">
              <span className="status-dot" />
              AETHERON Assistant
              <span className="chip-chevron">▾</span>
            </div>
          </div>

          <div className="top-actions">
            <button
              type="button"
              onClick={() => setShowPricing(true)}
              style={{
                border: "1px solid #8060e8",
                borderRadius: 10,
                background: "transparent",
                color: "inherit",
                padding: "8px 12px",
                fontWeight: 700,
                cursor: "pointer",
                fontSize: 13
              }}
            >
              Plans &amp; pricing
            </button>

            <div className="language-chip">
              <Globe2 size={14} />
              English / தமிழ்
            </div>

            <button
              className="icon-btn theme-btn"
              onClick={() => setDark(value => !value)}
              aria-label={
                dark
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
            >
              {dark
                ? <Sun size={18} />
                : <Moon size={18} />}
            </button>
          </div>
        </header>

        {/* CONVERSATION */}

        <section
          className={
            "conversation " +
            (activeChat?.messages.length <= 1
              ? "welcome-view"
              : "")
          }
        >
          {activeChat?.messages.length <= 1 ? (
            <div className="welcome">
              <div className="hero-icon">
                <Bot size={34} />
                <span className="hero-spark">✦</span>
              </div>

              <div className="eyebrow">
                <span />
                YOUR EVERYDAY AI COMPANION
              </div>

              <h1>
                Hey there! What’s on
                <br className="desktop-break" />
                your <span>mind today?</span>
              </h1>

              <p className="welcome-sub">
                {WELCOME}
              </p>

              <div className="starter-grid">
                {starterPrompts.map(item => (
                  <button
                    key={item.title}
                    className="starter-card"
                    onClick={() =>
                      sendMessage(item.text)
                    }
                  >
                    <span className="starter-icon">
                      {item.icon}
                    </span>

                    <span className="starter-title">
                      {item.title}
                    </span>

                    <span className="starter-text">
                      {item.text}
                    </span>

                    <span className="starter-arrow">
                      ↗
                    </span>
                  </button>
                ))}
              </div>

              <div className="welcome-foot">
                <Sparkles size={14} />
                Curious minds welcome. Big questions too.
              </div>
            </div>
          ) : (
            <div className="messages">
              {activeChat?.messages.map(
                (message, index) => (
                  <div
                    key={index}
                    className={
                      "message-row " + message.role
                    }
                  >
                    {message.role === "assistant" && (
                      <div className="message-avatar">
                        <Bot size={17} />
                      </div>
                    )}

                    <div className="message-content">
                      <div className="message-author">
                        {message.role === "assistant"
                          ? "AETHERON AI"
                          : "You"}
                      </div>

                      <div className="message-bubble">
                        <FormattedMessage
                          content={message.content}
                        />
                      </div>

                      {message.role === "assistant" &&
                        message.content !== WELCOME && (
                          <button
                            type="button"
                            className="icon-btn"
                            title="Read response aloud"
                            aria-label="Read response aloud"
                            onClick={() =>
                              speakText(message.content)
                            }
                            style={{
                              marginTop: 6,
                              width: 34,
                              height: 34
                            }}
                          >
                            <Volume2 size={15} />
                          </button>
                        )}
                    </div>

                    {message.role === "user" && (
                      <div className="user-avatar">
                        Y
                      </div>
                    )}
                  </div>
                )
              )}

              {loading && (
                <div className="message-row assistant">
                  <div className="message-avatar">
                    <Bot size={17} />
                  </div>

                  <div className="message-content">
                    <div className="message-author">
                      AETHERON AI
                    </div>

                    <div className="typing">
                      <i />
                      <i />
                      <i />
                      <span>Thinking...</span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </section>

        {/* MESSAGE INPUT */}

        <div className="composer-wrap">
          {notice && (
            <div className="error-notice">
              {notice}
            </div>
          )}

          <form
            className="composer"
            onSubmit={event => {
              event.preventDefault();
              sendMessage();
            }}
          >
            <textarea
              ref={textareaRef}
              value={input}
              onChange={event =>
                setInput(event.target.value)
              }
              onKeyDown={event => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey
                ) {
                  event.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Message AETHERON..."
              rows={1}
              aria-label="Message AETHERON AI"
            />

            <div className="composer-bottom">
              <span>
                <kbd>↵</kbd> send
                <span className="composer-sep">·</span>
                <kbd>⇧ ↵</kbd> new line
              </span>

              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 8
              }}>
                {/* VOICE OUTPUT BUTTON */}

                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => {
                    setVoiceEnabled(current => {
                      const next = !current;

                      if (!next) {
                        stopSpeaking();
                      }

                      return next;
                    });
                  }}
                  aria-label={
                    voiceEnabled
                      ? "Turn voice replies off"
                      : "Turn voice replies on"
                  }
                  title={
                    voiceEnabled
                      ? "Voice replies on"
                      : "Voice replies off"
                  }
                  style={{
                    color: voiceEnabled
                      ? "#8ccead"
                      : "inherit",
                    border: "1px solid var(--border, #555)",
                    borderRadius: 10,
                    width: 40,
                    height: 40
                  }}
                >
                  {voiceEnabled
                    ? <Volume2 size={17} />
                    : <VolumeX size={17} />}
                </button>

                {/* INPUT LANGUAGE SWITCH */}

                <button
                  type="button"
                  className="icon-btn"
                  onClick={toggleVoiceLanguage}
                  title={
                    voiceLanguage === "en-IN"
                      ? "Switch microphone to Tamil"
                      : "Switch microphone to English"
                  }
                  aria-label="Change voice input language"
                  style={{
                    border: "1px solid var(--border, #555)",
                    borderRadius: 10,
                    width: 40,
                    height: 40,
                    fontSize: 11,
                    fontWeight: 800
                  }}
                >
                  {voiceLanguage === "en-IN"
                    ? "EN"
                    : "TA"}
                </button>

                {/* MICROPHONE BUTTON */}

                <button
                  type="button"
                  className="icon-btn"
                  onClick={toggleListening}
                  aria-label={
                    isListening
                      ? "Stop listening"
                      : "Speak to AETHERON"
                  }
                  title={
                    isListening
                      ? "Stop listening"
                      : "Speak to AETHERON"
                  }
                  style={{
                    color: isListening
                      ? "#ef7777"
                      : "inherit",
                    border: "1px solid var(--border, #555)",
                    borderRadius: 10,
                    width: 40,
                    height: 40
                  }}
                >
                  {isListening
                    ? <MicOff size={17} />
                    : <Mic size={17} />}
                </button>

                {/* SEND BUTTON */}

                <button
                  className="send-btn"
                  type="submit"
                  disabled={!input.trim() || loading}
                  aria-label="Send message"
                >
                  <Send size={17} />
                </button>
              </div>
            </div>

            {voiceNotice && (
              <div
                role="status"
                style={{
                  fontSize: 12,
                  opacity: 0.8,
                  padding: "6px 2px"
                }}
              >
                {voiceNotice}
              </div>
            )}
          </form>

          <div className="disclaimer">
            AETHERON AI can make mistakes. Double-check important information.
          </div>
        </div>
      </main>
    </div>
  );
}

// -----------------------------------------
// AUTHENTICATION AND LOADING STYLES
// -----------------------------------------

const centerStyle = {
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexDirection: "column",
  gap: 12
};

const authPageStyle = {
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 20,
  background: "#09090f",
  color: "#fff"
};

const authCardStyle = {
  width: "100%",
  maxWidth: 410,
  padding: 30,
  borderRadius: 20,
  background: "#171722",
  border: "1px solid #303044",
  textAlign: "center",
  boxSizing: "border-box"
};

const authLogoStyle = {
  width: 58,
  height: 58,
  margin: "0 auto 16px",
  borderRadius: 18,
  background: "#7555d9",
  display: "flex",
  alignItems: "center",
  justifyContent: "center"
};

const authInputStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "14px 15px",
  marginTop: 13,
  borderRadius: 10,
  border: "1px solid #414155",
  background: "#10101a",
  color: "#fff",
  fontSize: 15,
  outline: "none"
};

const authButtonStyle = {
  width: "100%",
  padding: 14,
  marginTop: 18,
  border: "none",
  borderRadius: 10,
  background: "#8060e8",
  color: "#fff",
  fontWeight: 700,
  fontSize: 15,
  cursor: "pointer"
};

const authNoticeStyle = {
  padding: 12,
  borderRadius: 9,
  background: "#29243b",
  color: "#ddd0ff",
  fontSize: 13,
  lineHeight: 1.5
};

const switchButtonStyle = {
  border: "none",
  background: "transparent",
  color: "#b49aff",
  cursor: "pointer",
  fontWeight: 700,
  fontSize: 14
};

// -----------------------------------------
// START REACT
// -----------------------------------------

createRoot(
  document.getElementById("root")
).render(<App />);
