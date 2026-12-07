document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.page !== "voice") return;

  const CHAT_API = location.protocol === "file:" ? "http://localhost:4317/api/chat" : "/api/chat";
  const VOICE_API = location.protocol === "file:" ? "http://localhost:4317/api/voice-assistant" : "/api/voice-assistant";
  const accountId = (() => {
    try {
      const id = sessionStorage.getItem("aera_session") || localStorage.getItem("aera_session");
      const users = JSON.parse(localStorage.getItem("aera_users") || "{}");
      const user = users[id];
      return user?.role === "user" ? user.id : "guest";
    } catch { return "guest"; }
  })();
  const CHAT_STORAGE_KEY = `aera.chat.conversations.v1.${accountId}`;
  const VOICE_STORAGE_KEY = `aera.voice.v1.${accountId}`;
  const AUTO_SEND_DELAY_MS = 1800;
  const SAID_YES = /^(?:(?:yes|yeah|yep|yup|sure|absolutely|sounds good|ok|okay|go ahead|log it|confirm|do it|do that|save it|record it|proceed|oo|opo|sige(?: po)?|please do)(?:[, ]+(?:please|go ahead|log it|confirm|do it|do that|save it|record it|proceed|it))*)[.!?\s]*$/i;
  const SAID_NO = /^(?:no|nope|cancel|never ?mind|don'?t log it|stop|huwag|hindi)[.!?\s]*$/i;

  const WORDS = {
    "en-US": {
      logged: "Done. I've logged it.",
      cancelled: "Okay, I won't log that.",
      confirmHint: "Say “yes” to log it or “cancel” to discard it, or tell me what to change.",
      askHint: "I'm listening. Just answer out loud.",
      canSay: "You can say",
      or: "or",
      noSpeech: "I didn't hear anything. Tap the microphone and answer when you're ready.",
      blocked: "Microphone access is blocked. Allow it in your browser, or type your answer and press Finish speaking.",
    },
    "fil-PH": {
      logged: "Tapos na. Na-log ko na.",
      cancelled: "Sige, hindi ko ito ila-log.",
      confirmHint: "Sabihing “oo” para i-log ito o “cancel” para itapon, o sabihin kung ano ang babaguhin.",
      askHint: "Nakikinig ako. Sagutin mo lang nang malakas.",
      canSay: "Puwede mong sabihin",
      or: "o",
      noSpeech: "Wala akong narinig. I-tap ang mikropono at sumagot kapag handa ka na.",
      blocked: "Naka-block ang mikropono. Payagan ito sa browser, o i-type ang sagot at pindutin ang Finish speaking.",
    },
  };

  const SAMPLE_TRANSCRIPTS = [
    "“I took the bus for twelve kilometers to the farmers’ market today.”",
    "“I ate two pieces of fried chicken for lunch.”",
    "“I rode a jeepney for six kilometers to school this morning.”",
    "“I used 15 kWh of electricity at home today.”",
    "“I walked three kilometers instead of taking a tricycle.”",
    "“I threw away half a kilogram of plastic waste today.”",
  ];

  const WAYS_TO_ASK = {
    log: [
      "“I cycled 8 kilometers to work.”",
      "“I took a 10 km bus ride this morning.”",
      "“I ate 250 grams of beef for dinner.”",
      "“I used 12 kWh of electricity today.”",
    ],
    ask: [
      "“How did my food emissions change?”",
      "“What’s my biggest emission category this month?”",
      "“How much CO₂e have I logged so far?”",
      "“Compare my travel and energy footprint.”",
    ],
    idea: [
      "“What’s one thing I can do this week?”",
      "“Suggest a low-carbon swap for my daily commute.”",
      "“How can I cut down my home electricity use?”",
      "“Give me an easy meal swap to lower my footprint.”",
    ],
  };

  const FEMALE_FIRST = [
    "Samantha",
    "Aria",
    "Jenny",
    "Zira",
    "Google US English",
    "Google UK English Female",
    "Karen",
    "Victoria",
    "Moira",
    "Tessa",
    "Fiona",
    "Ava",
    "Michelle",
    "Sonia",
    "Libby",
  ];
  const FEMALE_NAME =
    /female|samantha|aria|jenny|zira|karen|victoria|moira|tessa|fiona|ava\b|michelle|sonia|libby|emma|allison|susan|catherine|hazel|heera|serena|natasha|joanna|salli|kendra|kimberly|ivy/i;
  const MALE_NAME =
    /\bmale|david|mark\b|guy\b|alex\b|daniel|fred\b|james|george|ryan|rishi|christopher|eric\b|roger|brian|thomas|oliver|tom\b|steffan|matthew|joey|justin|kevin|arthur|gordon/i;

  const $ = (id) => document.getElementById(id);
  const micBtn = $("voiceMic");
  const finishBtn = $("fin");
  const cancelBtn = $("cn");
  const actionsBar = $("vb");
  const chip = $("tm");
  const transcriptBox = $("tx");
  const statusNote = $("vn");
  const heading = document.querySelector(".vc h2");
  const langSelect = $("voiceLang");
  const replyBox = $("voiceReply");
  const replyText = $("voiceReplyText");
  const replayButton = $("voiceReplay");
  const hintBox = $("voiceHint");
  const proposalBox = $("voiceProposal");
  const itemsList = $("voiceItems");
  const totalEl = $("voiceTotal");
  const confirmBtn = $("voiceConfirm");
  const discardBtn = $("voiceDiscard");
  const doneBox = $("voiceDone");
  const doneText = $("voiceDoneText");
  const T = window.Tracker;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const pick = (list, exclude) => {
    const pool = list.length > 1 && exclude ? list.filter((x) => x !== exclude) : list;
    return pool[Math.floor(Math.random() * pool.length)];
  };
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const speechLang = () => (langSelect.value === "Filipino" ? "fil-PH" : "en-US");

  let recognition = null;
  let previewRecognition = null;
  let previewShouldRun = false;
  let previewResults = [];
  let audioRecorder = null;
  let audioStream = null;
  let audioChunks = [];
  let recordingAudio = false;
  let discardAudio = false;
  let listening = false;
  let busy = false;
  let hasSpoken = false;
  let silenceTimer = null;
  let showingPlaceholder = true;
  let currentSample = pick(SAMPLE_TRANSCRIPTS);
  let pending = null;
  let asked = 0;
  let exchangeStart = 0;
  let speakRequest = 0;

  const convId = new URLSearchParams(location.search).get("conv") || String(Date.now());
  let conversation = [];
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || "[]");
    const existing = Array.isArray(saved) ? saved.find((c) => String(c.id) === String(convId)) : null;
    if (existing && Array.isArray(existing.messages)) {
      conversation = existing.messages.map((m) => ({ role: m.role, text: m.text }));
    }
  } catch {}
  exchangeStart = conversation.length;

  const backToChatLink = document.querySelector('a[href^="AIChat.html"]');
  const syncBackToChatLink = () => {
    if (backToChatLink) backToChatLink.href = `AIChat.html?conv=${encodeURIComponent(convId)}`;
  };
  syncBackToChatLink();

  const ways = document.querySelectorAll(".ways h4 + p");
  if (ways.length >= 3) {
    ways[0].textContent = pick(WAYS_TO_ASK.log);
    ways[1].textContent = pick(WAYS_TO_ASK.ask);
    ways[2].textContent = pick(WAYS_TO_ASK.idea);
  }

  const setStatus = (label, note, title) => {
    chip.textContent = label;
    document.querySelector(".vc")?.setAttribute("data-voice-state", label.toLowerCase().replace(/[^a-z]+/g, "-"));
    if (note !== null && note !== undefined) statusNote.textContent = note;
    if (title) heading.textContent = title;
  };
  const setActionsVisible = (visible) => {
    actionsBar.hidden = !visible;
  };
  const setPlaceholder = (on) => {
    showingPlaceholder = on;
    transcriptBox.classList.toggle("sample", on);
    if (on) transcriptBox.textContent = currentSample;
  };
  const setBusy = (flag) => {
    busy = flag;
    for (const button of [finishBtn, confirmBtn, discardBtn]) {
      button.disabled = flag;
    }
  };
  const clearSilenceTimer = () => {
    clearTimeout(silenceTimer);
    silenceTimer = null;
  };
  const stopSpeaking = () => {
    speakRequest++;
    window.speechSynthesis?.cancel();
  };

  const hideResponse = () => {
    replyBox.hidden = true;
    hintBox.hidden = true;
    proposalBox.hidden = true;
    doneBox.hidden = true;
  };

  const showReply = (text, options = []) => {
    const words = WORDS[speechLang()];
    replyText.textContent = text;
    replyBox.hidden = false;
    hintBox.textContent = `${words.canSay}: ${options.map((o) => `“${o}”`).join(` ${words.or} `)}.`;
    hintBox.hidden = !options.length;
  };

  const showProposal = ({ items, total }) => {
    itemsList.innerHTML = items
      .map(
        (item) => `<li>
          <div>
            <b>${esc(item.summary)}</b>
            <span class="meta">${esc(item.type)} · ${esc(item.category)} · ${esc(item.quantity)} ${esc(item.unit)}${item.category === "Transportation" ? ` · ${item.trips} ${Number(item.trips) === 1 ? "trip" : "trips"} · ${item.passengers} ${Number(item.passengers) === 1 ? "person" : "people"}` : ""}</span>
            ${item.assumption ? `<span class="meta">${esc(item.assumption)}</span>` : ""}
          </div>
          <strong>${T.formatKg(item.emissions)} kg CO₂e</strong>
          ${item.warning ? `<p class="warn">${esc(item.warning)}</p>` : ""}
        </li>`,
      )
      .join("");
    totalEl.textContent = `Total ${T.formatKg(total)} kg CO₂e`;
    totalEl.hidden = items.length < 2;
    proposalBox.hidden = false;
  };

  const womanVoice = (lang) => {
    const all = window.speechSynthesis.getVoices();
    if (lang === "fil-PH") {
      const filipino = all.filter((v) => /^(fil|tl)/i.test(v.lang));
      return (
        filipino.find((v) => /female|rosa|blessica/i.test(v.name) && !MALE_NAME.test(v.name)) ||
        filipino.find((v) => FEMALE_NAME.test(v.name) && !MALE_NAME.test(v.name)) ||
        null
      );
    }
    const english = all.filter((v) => /^en/i.test(v.lang));
    if (!english.length) return null;
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(VOICE_STORAGE_KEY) || "null");
    } catch {}
    let voice = saved && english.find((v) => v.name === saved);
    if (voice) return voice;
    for (const name of FEMALE_FIRST) {
      voice = english.find((v) => v.name.includes(name) && !MALE_NAME.test(v.name));
      if (voice) break;
    }
    voice = voice || english.find((v) => FEMALE_NAME.test(v.name) && !MALE_NAME.test(v.name));
    if (voice) {
      try {
        localStorage.setItem(VOICE_STORAGE_KEY, JSON.stringify(voice.name));
      } catch {}
      return voice;
    }
    return english.find((v) => !MALE_NAME.test(v.name)) || english[0];
  };

  const speak = (text, onDone) => {
    if (!("speechSynthesis" in window)) {
      if (onDone) setTimeout(onDone, 0);
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    const request = ++speakRequest;
    const finish = () => {
      if (request !== speakRequest) return;
      setStatus("Ready", null, "Tap to speak");
      if (onDone) setTimeout(onDone, 250);
    };
    const clean = String(text || "").replace(/CO₂e|CO2e/g, "carbon dioxide equivalent");
    const lang = speechLang();
    const say = () => {
      if (request !== speakRequest) return;
      const utterance = new SpeechSynthesisUtterance(clean);
      const voice = womanVoice(lang);
      if (voice) utterance.voice = voice;
      utterance.lang = voice ? voice.lang : lang;
      utterance.rate = 1.02;
      utterance.onstart = () => setStatus("Speaking", null, "AERA AI is speaking");
      utterance.onend = utterance.onerror = finish;
      synth.speak(utterance);
    };
    if (synth.getVoices().length) return say();
    let ran = false;
    const run = () => {
      if (ran) return;
      ran = true;
      synth.removeEventListener("voiceschanged", run);
      say();
    };
    synth.addEventListener("voiceschanged", run);
    setTimeout(run, 1200);
  };

  const activityContext = () => {
    const rows = window.Tracker?.read() || [];
    if (!rows.length) return null;
    const month = Tracker.today().slice(0, 7);
    const monthRows = rows.filter((r) => String(r.date || "").startsWith(month));
    const byCategory = {};
    for (const r of monthRows) byCategory[r.category] = (byCategory[r.category] || 0) + Number(r.emissions || 0);
    return {
      total: Number(monthRows.reduce((sum, r) => sum + Number(r.emissions || 0), 0).toFixed(2)),
      activities: monthRows.length,
      byCategory,
    };
  };

  const localDataReply = (query) => {
    const q = String(query || "").toLowerCase();
    const isDataQuestion = /\b(review|summary|summari[sz]e|how much|how many|total|biggest|highest|largest|most|compare|compared|change|trend|progress|doing)\b/.test(q)
      && /\b(my|i|me|our|logged|activity|activities|footprint|emission|emissions|carbon|data|tracker|month|category|categories|trend|progress)\b/.test(q);
    if (!isDataQuestion) return null;
    const rows = (window.Tracker?.read() || []).filter((row) => row && /^\d{4}-\d{2}-\d{2}$/.test(String(row.date || "")));
    if (!rows.length) return speechLang() === "fil-PH"
      ? "Wala pa akong nakikitang naka-log na aktibidad sa tracker mo."
      : "I don’t see any activities logged in your tracker yet.";
    const today = window.Tracker?.today?.() || new Date().toISOString().slice(0, 10);
    const thisMonth = today.slice(0, 7);
    const previousDate = new Date(`${thisMonth}-01T12:00:00`);
    previousDate.setMonth(previousDate.getMonth() - 1);
    const lastMonth = previousDate.toISOString().slice(0, 7);
    const total = (list) => list.reduce((sum, row) => sum + Number(row.emissions || 0), 0);
    const monthRows = rows.filter((row) => row.date.startsWith(thisMonth));
    const lastRows = rows.filter((row) => row.date.startsWith(lastMonth));
    const byCategory = (list) => list.reduce((out, row) => {
      out[row.category] = (out[row.category] || 0) + Number(row.emissions || 0);
      return out;
    }, {});
    const currentByCategory = byCategory(monthRows);
    const top = Object.entries(currentByCategory).sort((a, b) => b[1] - a[1])[0];
    const fmt = (amount) => T.formatKg(amount);
    if (/\b(how many|number of|count)\b/.test(q)) {
      const monthScope = /\b(this month|so far this month)\b/.test(q);
      const count = monthScope ? monthRows.length : rows.length;
      return speechLang() === "fil-PH"
        ? `May ${count} ${monthScope ? "aktibidad ngayong buwan" : "naka-log na aktibidad sa kabuuan"}.`
        : `You have ${count} logged ${count === 1 ? "activity" : "activities"}${monthScope ? " this month" : " in total"}.`;
    }
    if (/\b(how much|total)\b/.test(q) && !/\b(compare|compared|change|trend)\b/.test(q)) {
      const monthScope = /\b(this month|so far this month)\b/.test(q);
      return speechLang() === "fil-PH"
        ? `Ang tinatayang kabuuan mo ay ${fmt(total(monthScope ? monthRows : rows))} kilo CO₂e${monthScope ? " ngayong buwan" : " sa lahat ng naka-log na aktibidad"}.`
        : `Your estimated total is ${fmt(total(monthScope ? monthRows : rows))} kg CO₂e${monthScope ? " this month" : " across all logged activities"}.`;
    }
    if (/\b(biggest|highest|largest|most)\b/.test(q)) {
      if (!top) return speechLang() === "fil-PH" ? "Wala pang aktibidad na naka-log ngayong buwan." : "There are no logged activities for this month yet.";
      return speechLang() === "fil-PH"
        ? `Ngayong buwan, ${top[0]} ang may pinakamataas na tinatayang emissions sa ${fmt(top[1])} kilo CO₂e.`
        : `This month, ${top[0]} is your highest category at an estimated ${fmt(top[1])} kg CO₂e.`;
    }
    if (/\b(compare|compared|change|trend|month over month)\b/.test(q)) {
      const current = total(monthRows), previous = total(lastRows);
      const delta = current - previous;
      const direction = delta > 0 ? "higher" : delta < 0 ? "lower" : "the same";
      return speechLang() === "fil-PH"
        ? `Sa ngayon, ${fmt(current)} kilo CO₂e ang naitala mo ngayong buwan kumpara sa ${fmt(previous)} noong nakaraang buwan.`
        : `So far, you’ve logged ${fmt(current)} kg CO₂e this month versus ${fmt(previous)} kg last month. That’s ${fmt(Math.abs(delta))} kg ${direction}.`;
    }
    if (/\b(review|summary|summari[sz]e|how am i doing|progress)\b/.test(q)) {
      const categories = Object.entries(currentByCategory).sort((a, b) => b[1] - a[1]).slice(0, 3)
        .map(([category, amount]) => `${category} (${fmt(amount)} kg)`).join(", ");
      return speechLang() === "fil-PH"
        ? `Ngayong buwan, ${monthRows.length} aktibidad ang naka-log mo na may tinatayang ${fmt(total(monthRows))} kilo CO₂e.`
        : `This month you’ve logged ${monthRows.length} ${monthRows.length === 1 ? "activity" : "activities"}, totaling an estimated ${fmt(total(monthRows))} kg CO₂e${categories ? `. Your top categories are ${categories}` : ""}.`;
    }
    return speechLang() === "fil-PH"
      ? `May ${fmt(total(rows))} kilo CO₂e kang naka-log sa kabuuan mula sa ${rows.length} aktibidad.`
      : `Across ${rows.length} logged activities, your tracker shows an estimated ${fmt(total(rows))} kg CO₂e in total.`;
  };

  const syncToChatHistory = (userText, botText) => {
    try {
      const list = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || "[]");
      const all = Array.isArray(list) ? list : [];
      let existing = all.find((c) => String(c.id) === String(convId));
      if (!existing) {
        existing = { id: convId, title: `Voice: ${userText.slice(0, 32)}`, pinned: false, updatedAt: Date.now(), messages: [] };
        all.unshift(existing);
      }
      const now = new Date().toISOString();
      existing.messages.push({ role: "user", text: userText, timestamp: now }, { role: "model", text: botText, timestamp: now });
      existing.updatedAt = Date.now();
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(all));
      syncBackToChatLink();
    } catch {}
  };

  const endExchange = () => {
    pending = null;
    asked = 0;
    exchangeStart = conversation.length;
  };

  const handleReply = (userText, data) => {
    conversation.push({ role: "model", text: data.reply });
    syncToChatHistory(userText, data.reply);
    hideResponse();
    pending = data.intent === "log" ? data.proposal : null;
    if (pending?.items) pending.items = pending.items.map((item) => ({ ...item, id: item.id || crypto.randomUUID() }));
    asked = data.intent === "clarify" ? asked + 1 : 0;
    showReply(data.reply, data.options);
    if (pending) showProposal(pending);
    const words = WORDS[speechLang()];
    const expectsAnswer = Boolean(pending) || data.intent === "clarify";
    setStatus("Ready", pending ? words.confirmHint : data.intent === "clarify" ? words.askHint : "", "Tap to speak");
    speak(data.reply, expectsAnswer ? listenForAnswer : undefined);
  };

  const sendMessage = async (text) => {
    setBusy(true);
    setActionsVisible(false);
    setStatus("Thinking", "AERA AI is processing your request…", "Thinking…");
    conversation.push({ role: "user", text });
    try {
      const localReply = localDataReply(text);
      if (localReply) {
        handleReply(text, { intent: "chat", reply: localReply, options: [] });
        return;
      }
      const response = await fetch(CHAT_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: conversation.slice(exchangeStart),
          activityContext: activityContext(),
          today: window.Tracker?.today(),
          language: speechLang(),
          clarifications: asked,
          voiceResponse: true,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Server error (${response.status})`);
      handleReply(text, data);
    } catch (error) {
      conversation.pop();
      setActionsVisible(true);
      setStatus("Error", `${error.message || "Could not reach AERA AI."} Press Finish speaking to try again.`, "Tap to speak");
    } finally {
      setBusy(false);
    }
  };

  const sendAudio = async (blob) => {
    if (blob.size > 4 * 1024 * 1024) {
      showTypingFallback("That recording is too large. Keep voice requests under about 20 seconds.");
      return;
    }
    setBusy(true);
    setActionsVisible(false);
    setStatus("Thinking", "AERA AI is processing your recording…", "Thinking…");
    try {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const response = await fetch(VOICE_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: conversation.slice(exchangeStart), audio: { mimeType: blob.type || "audio/webm", data: btoa(binary) }, activityContext: activityContext(), today: window.Tracker?.today(), language: speechLang(), clarifications: asked }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Server error (${response.status})`);
      const transcript = String(data.transcript || "").trim();
      if (!transcript) throw new Error("I could not make out the recording. Please try again.");
      setPlaceholder(false);
      transcriptBox.textContent = transcript;
      conversation.push({ role: "user", text: transcript });
      handleReply(transcript, data);
    } catch (error) {
      setActionsVisible(true);
      setStatus("Error", `${error.message || "Could not reach AERA AI."} Record again or type your request.`, "Tap to speak");
    } finally { setBusy(false); }
  };

  const finishInput = () => recordingAudio ? stopAudioRecording(false) : submitTranscript();

  const confirmLog = async () => {
    if (!pending || busy) return;
    const sessionId = sessionStorage.getItem("aera_session") || localStorage.getItem("aera_session");
    let currentUser = null;
    try {
      const users = JSON.parse(localStorage.getItem("aera_users") || "{}");
      currentUser = users[sessionId] || Object.values(users).find((item) => item?.id === sessionId || item?.email === sessionId);
    } catch {}
    if (currentUser?.role !== "user" || !sessionStorage.getItem("aera_user_token") && !localStorage.getItem("aera_user_token")) {
      setStatus("Sign in required", "Sign in to save activities to your account.", "Tap to speak");
      return;
    }
    setBusy(true);
    try {
      await window.AeraSync?.ready;
      const rows = pending.items.map(({ id, category, type, quantity, unit, date, note, trips, passengers, servingGrams }) =>
        Tracker.entry({ category, type, quantity, unit, date, note, trips, passengers, servingGrams }, id),
      );
      for (const row of rows) Tracker.save(row);
      await window.AeraSync?.flush();
      const syncStatus = window.AeraSync?.status?.();
      if (syncStatus?.lastError) {
        setStatus("Saved on this device", "Account sync is pending. AERA will retry when the connection is available.", "Tap to speak");
        return;
      }
    } catch {
      setStatus("Error", "Could not save to your tracker. Browser storage may be full or disabled.", "Tap to speak");
      return;
    } finally {
      setBusy(false);
    }
    const { items, total } = pending;
    const words = WORDS[speechLang()];
    const summary = items.map((item) => item.summary).join(items.length > 1 ? "; " : "");
    const spoken = speechLang() === "fil-PH"
      ? `Nai-log na ang aktibidad mo: ${summary}. Tinatayang ${T.formatKg(total)} kilo CO₂e ang inilabas nito.`
      : items.length === 1 && items[0].category === "Transportation"
        ? `Your ${items[0].type === "Bicycle" ? "cycling" : items[0].type === "Walking" ? "walking" : items[0].type.toLowerCase()} activity has been successfully logged. You travelled ${items[0].quantity} ${items[0].unit} in ${items[0].trips} ${Number(items[0].trips) === 1 ? "trip" : "trips"}, with ${items[0].passengers} ${Number(items[0].passengers) === 1 ? "person" : "people"}. Estimated emissions are ${T.formatKg(total)} kg CO₂e.`
        : `Your activity has been successfully logged: ${summary}. Estimated emissions are ${T.formatKg(total)} kg CO₂e.`;
    endExchange();
    hideResponse();
    doneText.textContent = `${items.length === 1 ? items[0].summary : `${items.length} activities`} · ${T.formatKg(total)} kg CO₂e`;
    doneBox.hidden = false;
    setStatus("Logged", "Saved to your tracker and analytics.", "Tap to speak");
    speak(spoken || words.logged);
  };

  const discardLog = () => {
    if (!pending || busy) return;
    const words = WORDS[speechLang()];
    endExchange();
    hideResponse();
    showReply(words.cancelled);
    setStatus("Ready", null, "Tap to speak");
    speak(words.cancelled);
  };

  const stopListening = () => {
    clearSilenceTimer();
    listening = false;
    micBtn.setAttribute("aria-pressed", "false");
    micBtn.classList.add("done");
    try {
      recognition?.stop();
    } catch {}
  };

  const stopLiveTranscriptPreview = () => {
    previewShouldRun = false;
    const active = previewRecognition;
    previewRecognition = null;
    try { active?.abort(); } catch {}
  };

  const startLiveTranscriptPreview = () => {
    if (!SpeechRecognition || !recordingAudio || previewShouldRun) return;
    previewShouldRun = true;
    previewResults = [];
    const run = () => {
      if (!previewShouldRun || !recordingAudio) return;
      let active;
      try { active = new SpeechRecognition(); } catch { previewShouldRun = false; return; }
      previewRecognition = active;
      active.lang = speechLang();
      active.interimResults = true;
      active.continuous = true;
      active.maxAlternatives = 3;
      active.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const alternatives = Array.from(event.results[i]);
          alternatives.sort((a, b) => (b.confidence || 0) - (a.confidence || 0));
          previewResults[i] = alternatives[0]?.transcript?.trim() || "";
        }
        const liveText = previewResults.filter(Boolean).join(" ").trim();
        if (recordingAudio && liveText) {
          setPlaceholder(false);
          transcriptBox.textContent = liveText;
        }
      };
      active.onerror = (event) => {
        if (previewRecognition === active) previewRecognition = null;
        if (["network", "not-allowed", "service-not-allowed", "language-not-supported"].includes(event.error)) {
          previewShouldRun = false;
          setStatus("Listening", "Live captions are unavailable here; your recording will still be transcribed when you finish.", "Listening…");
        }
      };
      active.onend = () => {
        if (previewRecognition === active) previewRecognition = null;
        if (previewShouldRun && recordingAudio) setTimeout(run, 180);
      };
      try { active.start(); } catch {
        if (previewRecognition === active) previewRecognition = null;
        previewShouldRun = false;
      }
    };
    run();
  };

  const showTypingFallback = (message) => {
    setPlaceholder(false);
    transcriptBox.textContent = "";
    setActionsVisible(true);
    setStatus("Type mode", `${message} Type your request below and press Finish speaking.`, "Type your request");
    transcriptBox.focus();
  };

  const stopAudioRecording = (discard = false) => {
    if (!recordingAudio) return;
    discardAudio = discard;
    stopLiveTranscriptPreview();
    if (audioRecorder && audioRecorder.state !== "inactive") audioRecorder.stop();
  };

  const startAudioRecording = async (reason = "Speech recognition is unavailable in this browser.") => {
    if (busy || recordingAudio) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      showTypingFallback(`${reason} This browser also does not support audio recording.`);
      return;
    }
    let stream;
    setActionsVisible(true);
    setStatus("Starting microphone", "Allow microphone access if your browser asks.", "Starting voice input…");
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"]
        .find((type) => MediaRecorder.isTypeSupported?.(type));
      audioRecorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      audioStream = stream;
      audioChunks = [];
      discardAudio = false;
      audioRecorder.ondataavailable = (event) => { if (event.data?.size) audioChunks.push(event.data); };
      audioRecorder.onerror = (event) => {
        const detail = event.error?.message || "Microphone recording failed.";
        stopAudioRecording(true);
        setActionsVisible(true);
        setStatus("Microphone unavailable", `${detail} Check microphone permission, or type your request below.`, "Type or try again");
      };
      audioRecorder.onstop = () => {
        stopLiveTranscriptPreview();
        const blob = new Blob(audioChunks, { type: audioRecorder.mimeType || "audio/webm" });
        audioStream?.getTracks().forEach((track) => track.stop());
        audioStream = null;
        recordingAudio = false;
        micBtn.setAttribute("aria-pressed", "false");
        micBtn.classList.add("done");
        if (!discardAudio && blob.size) sendAudio(blob);
        else if (!discardAudio) showTypingFallback("No audio was captured.");
      };
      audioRecorder.start(250);
      recordingAudio = true;
      micBtn.setAttribute("aria-pressed", "true");
      micBtn.classList.remove("done");
      setPlaceholder(false);
      transcriptBox.textContent = "Recording your voice…";
      setActionsVisible(true);
      setStatus("Listening", SpeechRecognition ? "Your words appear as you speak. Tap Finish speaking when done." : "Speak now, then tap Finish speaking.", "Listening…");
      startLiveTranscriptPreview();
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      showTypingFallback(`The browser could not start microphone recording${error?.message ? ` (${error.message})` : ""}. Check microphone permission.`);
    }
  };

  const startListening = () => {
    if (busy) return;
    stopSpeaking();

    if (location.protocol === "https:" && navigator.mediaDevices?.getUserMedia && window.MediaRecorder) {
      startAudioRecording();
      return;
    }

    if (!SpeechRecognition) {
      startAudioRecording();
      return;
    }

    try {
      recognition = new SpeechRecognition();
    } catch (error) {
      startAudioRecording(`Speech recognition could not initialize${error?.message ? ` (${error.message})` : ""}.`);
      return;
    }
    recognition.lang = speechLang();
    recognition.interimResults = true;
    recognition.continuous = true;

    let finalText = "";
    hasSpoken = false;
    setPlaceholder(false);
    transcriptBox.textContent = "";

    recognition.onstart = () => {
      listening = true;
      micBtn.setAttribute("aria-pressed", "true");
      micBtn.classList.remove("done");
      setActionsVisible(true);
      setStatus("Listening", "Speak now — I'll send automatically when you pause.", "Listening…");
    };

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += `${piece} `;
        else interim += piece;
      }
      const combined = (finalText + interim).trim();
      transcriptBox.textContent = combined;
      if (!combined) return;
      hasSpoken = true;
      clearSilenceTimer();
      silenceTimer = setTimeout(() => {
        if (listening && hasSpoken && !busy) submitTranscript();
      }, AUTO_SEND_DELAY_MS);
    };

    recognition.onerror = (event) => {
      stopListening();
      if (["network", "service-not-allowed", "language-not-supported"].includes(event.error)) {
        startAudioRecording(`Browser speech recognition is unavailable (${event.error}).`);
        return;
      }
      setPlaceholder(false);
      if (!transcriptBox.textContent.trim()) transcriptBox.textContent = "";
      setActionsVisible(true);
      const words = WORDS[speechLang()];
      const note = event.error === "no-speech" ? words.noSpeech : /not-allowed/.test(event.error) ? words.blocked : `Microphone error (${event.error}). Allow microphone access, or type your request below.`;
      setStatus("Microphone unavailable", note, "Type or try again");
    };

    recognition.onend = () => {
      if (!listening) return;
      if (hasSpoken && !busy) return submitTranscript();
      stopListening();
      setActionsVisible(false);
      setStatus("Ready", "Tap the microphone to speak.", "Tap to speak");
    };

    try {
      recognition.start();
    } catch (error) {
      stopListening();
      startAudioRecording(`Speech recognition could not start${error?.message ? ` (${error.message})` : ""}.`);
    }
  };

  const listenForAnswer = () => {
    if (SpeechRecognition && !listening && !busy) startListening();
  };

  const submitTranscript = () => {
    clearSilenceTimer();
    if (busy) return;
    if (listening) stopListening();

    const text = showingPlaceholder ? "" : transcriptBox.textContent.replace(/^["“]|["”]$/g, "").trim();
    if (!text) {
      setActionsVisible(false);
      setStatus("Ready", "Say or type something first.", "Tap to speak");
      return;
    }
    if (pending && SAID_YES.test(text)) return confirmLog();
    if (pending && SAID_NO.test(text)) return discardLog();
    sendMessage(text);
  };

  const resetTranscript = () => {
    hasSpoken = false;
    stopAudioRecording(true);
    stopListening();
    stopSpeaking();
    currentSample = pick(SAMPLE_TRANSCRIPTS, currentSample);
    setPlaceholder(true);
    setActionsVisible(false);
    setStatus("Ready", "Tap the microphone to speak. Pause when finished and AERA AI will respond.", "Tap to speak");
  };

  setPlaceholder(true);
  setActionsVisible(false);

  transcriptBox.addEventListener("focus", () => {
    if (!showingPlaceholder) return;
    setPlaceholder(false);
    transcriptBox.textContent = "";
  });
  transcriptBox.addEventListener("input", () => {
    if (transcriptBox.textContent.trim()) {
      setPlaceholder(false);
      setActionsVisible(true);
    } else if (!listening) {
      setActionsVisible(false);
    }
  });
  transcriptBox.addEventListener("blur", () => {
    if (!listening && !transcriptBox.textContent.trim()) {
      setPlaceholder(true);
      setActionsVisible(false);
    }
  });

  micBtn.addEventListener("click", () => (recordingAudio ? finishInput() : listening ? submitTranscript() : startListening()));
  finishBtn.addEventListener("click", finishInput);
  cancelBtn.addEventListener("click", resetTranscript);
  confirmBtn.addEventListener("click", confirmLog);
  discardBtn.addEventListener("click", discardLog);
  replayButton.disabled = !("speechSynthesis" in window);
  replayButton.addEventListener("click", () => {
    const text = replyText.textContent.trim();
    if (text) speak(text);
  });
  window.addEventListener("pagehide", stopSpeaking);
});

