import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import {
  Bot, Plus, Send, Sun, Moon, Menu, X, Sparkles,
  MessageSquare, Trash2, Globe2, LogOut, Mic, MicOff, Volume2, VolumeX
} from "lucide-react";
import "../styles.css";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase = SUPABASE_URL && SUPABASE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

const API_URL = "https://manish-ai.onrender.com";

const WELCOME =
  "Hi! I'm AETHERON AI. 👋 Ask me anything, and let's figure it out together!";

const starterPrompts = [
  { icon: "✦", title: "Explain a concept", text: "Explain a difficult science concept in simple words." },
  { icon: "⌘", title: "Help me code", text: "Teach me the basics of Python with a small example." },
  { icon: "∑", title: "Solve a problem", text: "Help me solve a maths problem step by step." },
  { icon: "文", title: "Speak Tamil", text: "வணக்கம்! உங்களைப் பற்றி அறிமுகப்படுத்துங்கள்." }
];

function newChat() {
  return {
    id: crypto.randomUUID(),
    title: "New chat",
    messages: [{ role: "assistant", content: WELCOME }]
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
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [chats, setChats] = useState([newChat()]);
  const [activeId, setActiveId] = useState(null);
  const [chatsLoaded, setChatsLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [dark, setDark] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [showPricing, setShowPricing] = useState(false);
  const [subscriptionPlan, setSubscriptionPlan] = useState("free");
  const [subscriptionLoading, setSubscriptionLoading] = useState(false);

  // Voice controls: browser speech recognition and speech synthesis.
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceNotice, setVoiceNotice] = useState("");
  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  const activeChat = chats.find(c => c.id === activeId) || chats[0];

  const storageKey = user ? `manish-chats-${user.id}` : null;

  // Supabase authentication session
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setAuthNotice(error.message);
      setSession(data?.session || null);
      setUser(data?.session?.user || null);
