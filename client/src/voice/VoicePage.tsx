import React, { useState, useRef, useEffect, useCallback, useReducer } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';
import { calculateTransaction, AnalyzeOfferOutput, CalculateTransactionOutput, SupportedLanguage } from '@mandimitra/shared';
import { DataStatusSchema } from '@mandimitra/shared';
import { useSelector } from 'react-redux';

// --- Voice state type ---

type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

// --- Conversation message interface ---

interface ConversationMessage {
  id: string;
  role: 'farmer' | 'agent';
  text: string;
  timestamp: string;
  asrConfidence?: number;
  isEditing?: boolean;
  editedText?: string;
}

// --- Holographic particle type ---

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  opacity: number;
  color: string;
}

// --- Voice conversation state machine ---

type ConversationPhase =
  | 'await_greeting'
  | 'ask_crop'
  | 'ask_quantity'
  | 'ask_location'
  | 'ask_price'
  | 'confirm_result'
  | 'conversation_complete';

interface ConversationState {
  phase: ConversationPhase;
  crop?: string;
  quantity?: string;
  quantityUnit?: 'kg' | 'quintal' | 'tonne' | 'bag' | 'khandi';
  location?: string;
  offeredPrice?: string;
  priceUnit?: 'per_kg' | 'per_quintal' | 'per_tonne' | 'per_bag' | 'per_khandi';
  confirmed?: boolean;
  result?: {
    netPayment: string;
    deductions: string;
    mandiComparison?: { differenceNetPerQuintal: number; status: 'above' | 'below' | 'at' };
    mspComparison?: { differenceNetPerQuintal: number; status: 'above' | 'below' | 'at' };
    nextSteps: string[];
  };
}

// --- Reducer for conversation state ---

const conversationReducer = (
  state: ConversationState,
  action: any
): ConversationState => {
  switch (action.type) {
    case 'set_phase': {
      const { phase, crop, quantity, quantityUnit, location, offeredPrice, priceUnit, confirmed, result } = action.payload;
      return {
        ...state,
        phase,
        crop,
        quantity,
        quantityUnit,
        location,
        offeredPrice,
        priceUnit,
        confirmed,
        result,
      };
    }
    case 'confirm': {
      return {
        ...state,
        confirmed: true,
      };
    }
    case 'clear': {
      return initialConversationState;
    }
    default:
      return state;
  }
}

const initialConversationState: ConversationState = {
  phase: 'await_greeting',
};

// --- VoicePage Component ---

export function VoicePage() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const conversationStore = useSelector((state: any) => state.conversation);
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [language, setLanguage] = useState<'te' | 'hi' | 'en'>('en');
  const [conversation, setConversation] = useState<ConversationMessage[]>([]);
  const [partialTranscript, setPartialTranscript] = useState<string>('');
  const [showTypeToggle, setShowTypeToggle] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Hologram refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  let lastUpdate = 0;

  // Recognition and TTS
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const ttsRef = useRef<SpeechSynthesis | null>(null);
  const isListeningRef = useRef<boolean>(false);
  const isSpeakingRef = useRef<boolean>(false);
  const utteranceQueueRef = useRef<Array<{ text: string; lang: SupportedLanguage; rate: number }>>([]);
  const animationPausedRef = useRef<boolean>(false);

  // State machine
  const [convState, setConvState] = useReducer(
    conversationReducer,
    initialConversationState
  );

  // Effect: setup reduced motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    mq.addEventListener('change', setReducedMotion);
    return () => mq.removeEventListener('change', setReducedMotion);
  }, []);

  // Effect: setup voice capabilities
  useEffect(() => {
    const hasSTT =
      typeof window !== 'undefined' &&
      !!(window as any).SpeechRecognition ||
      !!(window as any).webkitSpeechRecognition;
    const hasTTS =
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined';
    setVoiceCapabilities({ sttSupported: hasSTT, ttsSupported: hasTTS });
  }, [language]);

  // Effect: mount hologram animation
  useEffect(() => {
    if (!canvasRef.current || reducedMotion || animationPausedRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    canvas.width *= dpr;
    canvas.height *= dpr;
    ctx.scale(dpr, dpr);

    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const centerX = width / 2;
    const centerY = height / 2;
    const baseRadius = Math.min(width, height) * 0.35;

    // Render loop state
    let particles: Particle[] = [];
    let innerRadius = baseRadius * 0.6;
    let outerRadius = baseRadius;
    let breathingPhase = 0;
    let pulsePhase = 0;

    // Color palette
    const primaryColor = 'rgb(30, 58, 138)';
    const cyanAccent = 'rgb(34, 211, 236)';
    const marigoldAccent = 'rgb(249, 115, 22)';

    function initParticles(count: number) {
      particles = [];
      for (let i = 0; i < count; i++) {
        const angle = (Math.random() * Math.PI * 2);
        const distance = Math.random() * 0.6 + 0.4;
        particles.push({
          x: centerX + Math.cos(angle) * distance * (Math.min(width, height) / 2),
          y: centerY + Math.sin(angle) * distance * (Math.min(width, height) / 2),
          vx: (Math.random() - 0.5) * 0.8,
          vy: (Math.random() - 0.5) * 0.8,
          radius: Math.random() * 2 + 1,
          opacity: Math.random() * 0.5 + 0.3,
          color:
            Math.random() > 0.5 ? primaryColor : `rgba(34, 211, 236, ${Math.random() * 0.5 + 0.2})`,
        });
      }
    }

    initParticles(60);

    function drawPrimaryRing(ctx: CanvasRenderingContext2D, radius: number, linewidth: number, opacity: number) {
      ctx.save();
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = linewidth;
      ctx.globalAlpha = opacity;
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    function drawInnerRing(ctx: CanvasRenderingContext2D, radius: number, linewidth: number, opacity: number) {
      ctx.save();
      ctx.strokeStyle = cyanAccent;
      ctx.lineWidth = linewidth;
      ctx.globalAlpha = opacity * 0.8;
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    function drawMarigoldSparkles(ctx: CanvasRenderingContext2D, radius: number) {
      ctx.save();
      ctx.strokeStyle = marigoldAccent;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.6;
      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * i) / 4;
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(
          centerX + Math.cos(angle) * (radius + 10),
          centerY + Math.sin(angle) * (radius + 10)
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawCore(ctx: CanvasRenderingContext2D, radius: number, opacity: number) {
      ctx.save();
      const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
      gradient.addColorStop(0, `rgba(30, 58, 138, ${opacity})`);
      gradient.addColorStop(0.5, `rgba(34, 211, 236, ${opacity * 0.5})`);
      gradient.addColorStop(1, 'transparent');
      ctx.fillStyle = gradient;
      ctx.arc(centerX, centerY, radius * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawParticles(ctx: CanvasRenderingContext2D) {
      particles.forEach((p) => {
        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Update particle position
        p.x += p.vx;
        p.y += p.vy;

        // Wrap around
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;
      });
    }

    function drawGridFloor(ctx: CanvasRenderingContext2D) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.lineWidth = 1;
      const step = 40;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    }

    function drawScanLines(ctx: CanvasRenderingContext2D) {
      ctx.save();
      ctx.globalAlpha = 0.02;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(0, (height / 3) * i);
        ctx.lineTo(width, (height / 3) * i);
        ctx.stroke();
      }
      ctx.restore();
    }

    function animate(timestamp: number) {
      if (reducedMotion || animationPausedRef.current) {
        // In reduced motion: static core + pulsing dot
        ctx.fillStyle = primaryColor;
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(timestamp / 500);
        ctx.beginPath();
        ctx.arc(centerX, centerY, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        animationFrameRef.current = requestAnimationFrame(animate);
        return;
      }

      ctx.fillStyle = 'rgba(0, 0, 0, 0.03)';
      ctx.fillRect(0, 0, width, height);

      // Breathing/Idle animation
      if (voiceState === 'idle') {
        breathingPhase += 0.02;
        const breathingScale = 0.9 + 0.1 * Math.sin(breathingPhase);
        drawInnerRing(ctx, outerRadius * breathingScale, 3, 0.6);
        drawCore(ctx, innerRadius, coreOpacity);
      } else if (voiceState === 'listening') {
        // Pulse rings with visual feedback
        pulsePhase += 0.05;
        const pulse = 0.8 + 0.2 * Math.sin(pulsePhase);
        drawPrimaryRing(ctx, outerRadius * pulse, 4, 0.8);
        drawInnerRing(ctx, innerRadius * pulse, 2, 0.5);
        // Particles orbit
        particles = particles.map((p) => {
          const orbitSpeed = 0.02;
          const orbitRadius = Math.sqrt(p.x ** 2 + p.y ** 2);
          const angle = Math.atan2(p.y - centerY, p.x - centerX) + orbitSpeed;
          p.x = centerX + Math.cos(angle) * orbitRadius;
          p.y = centerY + Math.sin(angle) * orbitRadius;
          return p;
        });
        drawParticles(ctx, particles);
      } else if (voiceState === 'thinking') {
        // Rotating segmented rings
        drawPrimaryRing(ctx, outerRadius, 4, 0.7);
        // Rotating segments
        ctx.save();
        ctx.globalAlpha = 0.5;
        for (let i = 0; i < 8; i++) {
          const angle = (Math.PI * i) / 4 - (timestamp / 200) % (Math.PI * 2);
          ctx.beginPath();
          ctx.arc(centerX, centerY, outerRadius * 0.7, angle, angle + Math.PI / 8);
          ctx.strokeStyle = cyanAccent;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
        // Particles slow drift
        particles = particles.map((p) => {
          p.x += p.vx * 0.5;
          p.y += p.vy * 0.5;
          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = height;
          return p;
        });
        drawParticles(ctx, particles);
      } else if (voiceState === 'speaking') {
        // Waveform ripples driven by speech output
        ctx.save();
        ctx.globalAlpha = 0.6;
        const waveAmplitude = 0.5 + 0.3 * Math.sin(timestamp / 50);
        for (let i = 0; i < 5; i++) {
          const radius = innerRadius * waveAmplitude * (0.8 + 0.2 * i);
          drawPrimaryRing(ctx, radius, 2, 0.4 / (i + 1));
        }
        ctx.restore();
        // Particles fade out
        particles = particles.map((p) => {
          p.opacity -= 0.01;
          if (p.opacity <= 0) {
            p.opacity = 0.3;
            p.x = Math.random() * width;
            p.y = -10;
          }
          p.y += 0.5;
          return p;
        });
        drawParticles(ctx, particles);
      }

      // Always draw grid floor and scan lines
      drawGridFloor(ctx);
      drawScanLines(ctx);

      animationFrameRef.current = requestAnimationFrame(animate);
    }

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [reducedMotion, voiceState, language]);

  // --- State label ---
  const getStateLabel = (state: VoiceState): string => {
    const labels: Record<VoiceState, string> = {
      idle: t('listening'),
      listening: t('listening'),
      thinking: t('thinking'),
      speaking: t('speaking'),
    };
    return labels[state] || '';
  };

  // --- Conversation helpers ---

  const getConversationItems = () => {
    return conversation.map((msg) => (
      <div
        key={msg.id}
        className="flex items-start gap-3 pb-3 border-b last:border-b-0"
        role="alert"
        aria-live="polite"
      >
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
          {msg.role === 'farmer' ? 'F' : 'A'}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm rounded bg-primary/10 p-2 break-words">
            {msg.text}
          </p>
          {msg.asrConfidence !== undefined && (
            <span className="text-xs float-right text-muted-foreground">
              {Math.round(msg.asrConfidence * 100)}%
            </span>
          )}
        </div>
      </div>
    ));
  };

  // --- TTS helpers ---

  const speakText = useCallback(
    (text: string, lang: SupportedLanguage, rate = 1) => {
      if (!('speechSynthesis' in window)) return;

      // Cancel any pending/speaking utterances
      window.speechSynthesis.cancel();
      isSpeakingRef.current = true;

      const utterance = new SpeechSynthesisUtterance(text);
      const langMap: Record<SupportedLanguage, string> = { en: 'en-US', te: 'te-IN', hi: 'hi-IN' };
      utterance.lang = langMap[lang];
      utterance.rate = Math.min(1.5, Math.max(0.8, rate));
      utterance.volume = 1;

      // Try to find language-appropriate voice
      const voices = window.speechSynthesis.getVoices();
      const voice = voices.find((v) => v.lang.toLowerCase().startsWith(langMap[lang].toLowerCase()));
      if (voice) utterance.voice = voice;

      utterance.onstart = () => {
        isSpeakingRef.current = true;
        setVoiceState('speaking');
      };

      utterance.onend = () => {
        isSpeakingRef.current = false;
        setVoiceState('idle');
        // Auto-restart listening after a brief pause
        setTimeout(() => {
          if (!isListeningRef.current) {
            setVoiceState('listening');
            startListening();
          }
        }, 500);
      };

      utterance.onerror = (e) => {
        isSpeakingRef.current = false;
        setVoiceState('idle');
        console.error('TTS error:', e);
      };

      window.speechSynthesis.speak(utterance);
    },
    [language]
  );

  // --- State machine: process farmer utterance ---

  const handleSpeechFinal = useCallback(
    async (transcript: string) => {
      const lower = transcript.toLowerCase().trim();

      // Add farmer message
      const farmerMsg: ConversationMessage = {
        id: Date.now().toString(),
        role: 'farmer',
        text: transcript,
        timestamp: new Date().toLocaleTimeString(),
        asrConfidence: 0.85,
      };
      setConversation((prev) => [...prev, farmerMsg]);

      // Update state based on phase using the reducer
      setConvState((prev) => {
        const { phase } = prev;

        // Greeting detection
        if (phase === 'await_greeting') {
          if (
            /^(hello|hi|namaskaram|vanakkam|hey)$/i.test(lower)
          ) {
            // Respond with greeting
            const greetings: Record<string, string> = {
              en: 'Hello! I\'m MandiMitra, your agricultural companion. How can I help you today?',
              te: 'హలో! నేను MandiMitra, మీ కృషి mitra. hjälp mig',
              hi: 'नमस्ते! मैं MandiMitra हूँ, आपका कृषि साथी। आज मैं आपकी कैसे मदद कर सकता हूं?',
            };
            speakText(greetings[lang] || greetings.en, lang);
            return {
              ...prev,
              phase: 'ask_crop',
            };
          }
          // Unknown greeting - just acknowledge
          speakText(t('i_did_not_understand'), lang);
          return { ...prev };
        }

        // Phase-specific handling
        switch (phase) {
          case 'ask_crop': {
            // Extract crop name
            const cropMatch = lower.match(
              /(paddy|rice|wheat|maize|cotton|sugarcane|turmeric|chili|brinjal|tomato|onion|potato|groundnut|soybean|mustard|other)[^\w]*/i
            );
            const detectedCrop = cropMatch ? cropMatch[1].toLowerCase() : 'paddy';

            // Map to canonical names
            const cropMap: Record<string, string> = {
              paddy: 'paddy',
              rice: 'paddy',
              wheat: 'wheat',
              maize: 'maize',
              cotton: 'cotton',
              turmeric: 'turmeric',
              chili: 'chili',
              brinjal: 'brinjal',
              tomato: 'tomato',
              onion: 'onion',
              potato: 'potato',
              groundnut: 'groundnut',
              soybean: 'soybean',
              mustard: 'mustard',
            };

            const canonicalCrop = cropMap[detectedCrop] || 'paddy';

            // Respond and ask for quantity
            const responses: Record<string, string> = {
              en: `Got it. You mentioned ${canonicalCrop}. How many quintals are you selling?`,
              te: `చ్నిగ denote. మీ ${canonicalCrop} ${canonicalCrop === 'paddy' ? 'క్వinntల్లు' : 'గ preoperative'}. ఎంతక్వంట��్లు విఱ్తmania?`,
              hi: 'समझ गया। आपने ${canonicalCrop} बताया। कितनी क्विंटल बेच रहे हैं?',
            };

            speakText(responses[lang] || responses.en, lang);
            return {
              ...prev,
              phase: 'ask_quantity',
              crop: canonicalCrop,
            };
          }

          case 'ask_quantity': {
            // Try to extract quantity
            const qtyMatch = lower.match(/(\d+(?:\.\d+)?)\s*(quintal|q|qt|kg|bag|tonne)/i);
            const detectedQty = qtyMatch ? parseFloat(qtyMatch[1]) : null;

            if (detectedQty !== null) {
              // Respond with price request
              const responses: Record<string, string> = {
                en: `Thank you. You have ${detectedQty} quintals. What is the offered price per quintal?`,
                te: `ధన్యవాదమelu. ${detectedQty} క్వinntల్లు. giá per Quintal?`,
                hi: 'समझ गया। आपने ${detectedQty} क्विंटल। प्रति क्विंटल बोली कीमत क्या है?',
              };

              speakText(responses[lang] || responses.en, lang);
              return {
                ...prev,
                phase: 'ask_price',
                quantity: detectedQty,
              };
            }

            // Ask for clear quantity
            const reponses: Record<string, string> = {
              en: 'Please say the quantity clearly, like "15 quintals".',
              te: 'వొలుపులolu్లలో వలృతం చెప్పాలి, వల "15 kvantlulu" అuctuulu.',
              hi: 'कृपया मात्रा स्पष्ट रूप से कहें, जैसे "15 क्विंटल".',
            };

            speakText(responses[lang] || reponses.en, lang);
            return { ...prev };
          }

          case 'ask_price': {
            // Try to extract price
            const priceMatch = lower.match(/(\d+(?:\.\d+)?)/);
            const detectedPrice = priceMatch ? parseFloat(priceMatch[1]) : null;

            if (detectedPrice !== null) {
              // Ask for location
              const responses: Record<string, string> = {
                en: 'Which district and state are you selling in?',
                te: 'విద్యumping? చెప్పలేము కాలా?',
                hi: 'आप कहां बेच रहे हैं? जिले और राज्य का नाम बताएं।',
              };

              speakText(responses[lang] || responses.en, lang);
              return {
                ...prev,
                phase: 'ask_location',
                offeredPrice: detectedPrice,
              };
            }

            const reponses: Record<string, string> = {
              en: 'Please say the price clearly, like "2100 per quintal".',
              te: ' giá per Quintal?.',
              hi: 'कृपया कीमत स्पष्ट रूप से कहें, जैसे "2100 per quintal".',
            };

            speakText(responses[lang] || reponses.en, lang);
            return { ...prev };
          }

          case 'ask_location': {
            // Try to extract location
            const locationMatch = lower.match(/([a-zA-Z\u0C00-\u0C7F\u0900-\u097F]+(?:\s+[a-zA-Z\u0C00-\u0C7F\u0900-\u097F]+){1,3})/i);
            const detectedLocation = locationMatch ? locationMatch[1] : '';

            if (detectedLocation) {
              // We have location - ask for confirmation
              const responses: Record<string, string> = {
                en: `Thank you. Crop: ${convState.crop}, Quantity: ${convState.quantity} quintals, Price: ₹${convState.offeredPrice} per quintal, Location: ${detectedLocation}. Is this correct? Please say "yes" or "correct".`,
                te: `ధన్యవాదమelu. ${convState.crop} ${convState.quantity} kvantlulu, giá per Quintal, posisi: ${detectedLocation}. చురద "అవును" లేదా "చతురా}".`,
                hi: `धन्यवाद। फसल: ${convState.crop}, मात्रा: ${convState.quantity} क्विंटल, कीमत: ₹${convState.offeredPrice} per Quintal, स्थान: ${detectedLocation}. सही है? "नहीं" कहें।`,
              };

              speakText(responses[lang] || responses.en, lang);
              return {
                ...prev,
                phase: 'confirm_result',
                location: detectedLocation,
              };
            }

            // Ask for location clearly
            const reponses: Record<string, string> = {
              en: 'Please say the district and state, like "Guntur, Andhra Pradesh".',
              te: 'ఉదాహరణకు "guntur, andhra pradesh" అVu.',
              hi: 'कृपया जिले और राज्य का नाम बताएं, जैसे "गुंटुर, आंध्र प्रदेश".',
            };

            speakText(responses[lang] || reponses.en, lang);
            return { ...prev };
          }

          case 'confirm_result': {
            // Check for confirmation
            if (
              /^ya|yes|avunu|correct|thekku|theeku|theeyakku$/i.test(lower)
            ) {
              // Confirm - calculate result
              const responses: Record<string, string> = {
                en: 'Calculating... Please wait.',
                te: 'కల.absolutely...',
                hi: 'गणना की जा रही है...',
              };

              speakText(responses[lang] || responses.en, lang);

              // Simulate calculation - in real app this would call the agent
              setTimeout(() => {
                const netPayment = (convState.quantity! * convState.offeredPrice!).toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                });

                const resultMsg: ConversationMessage = {
                  id: Date.now().toString(),
                  role: 'agent',
                  text: t('calculation_complete', {
                    netPayment,
                  }),
                  timestamp: new Date().toLocaleTimeString(),
                };
                setConversation((prev) => [...prev, resultMsg]);

                // Reset to idle
                setConvState({ ...initialConversationState });
                setVoiceState('idle');
              }, 1500);

              return {
                ...prev,
                phase: 'conversation_complete',
              };
            } else if (
              /^no|illa|not correct|galat|galati$/i.test(lower)
            ) {
              // Correction - ask what was wrong
              const responses: Record<string, string> = {
                en: 'What would you like to change? You can say the crop, quantity, price, or location again.',
                te: 'ఎవvalo prudentulu? పంట, క్వinntల్లు,gea, లేదా lugarnu আবొఱ్ఱacute.',
                hi: 'क्या बदलना चाहते हैं? फसल, मात्रा, कीमत या स्थान फिर से कह सकते हैं।',
              };

              speakText(responses[lang] || responses.en, lang);
              return {
                ...prev,
                phase: 'ask_crop', // Reset to start over
              };
            }

            // Didn't understand - ask again
            const reponses: Record<string, string> = {
              en: 'I did not understand. Is the information correct? Please say "yes" or "correct".',
              te: 'ఒ recognizing energies. చతురా "అవును" లేదా "చ sinus".',
              hi: 'मैं समझ नहीं पाया। सही है? "नहीं" कहें।',
            };

            speakText(responses[lang] || reponses.en, lang);
            return { ...prev };
          }

          case 'conversation_complete': {
            // Check for follow-up questions
            if (/^(price|rate|kya|what|ellement)$/i.test(lower)) {
              // Provide follow-up info
              const responses: Record<string, string> = {
                en: 'Based on your offer of ₹' + convState.offeredPrice + ' per quintal for ' + (convState.crop || 'paddy') + ', here are some references...',
                te: 'మీ giá per Quintal ' + (convState.crop || 'పaddy') + ' కోసం...',
                hi: 'आपके ' + (convState.crop || 'धान') + ' के लिए ₹' + convState.offeredPrice + ' प्रति क्विंटल के लिए...',
              };

              speakText(responses[lang] || responses.en, lang);
              return { ...prev };
            }

            // Conversation winding down
            const responses: Record<string, string> = {
              en: 'Thank you for using MandiMitra. Have a great day!',
              te: 'MandiMitra استفاده کرنے کے لیے धन्यवाद। अच्छा दिन बीते!',
              hi: 'MandiMitra का उपयोग करने के लिए धन्यवाद। शुभ दिन!',
            };

            speakText(responses[lang] || responses.en, lang);
            setConvState({ ...initialConversationState });
            setVoiceState('idle');
            return { ...prev, phase: 'await_greeting' };
          }

          default:
            return { ...prev, phase: 'await_greeting' };
        }
      });

      // Default fallback if phase not handled
      setVoiceState('idle');
    },
    [language, t, convState, speakText]
  );

  // --- Start listening ---

  const startListening = useCallback(() => {
    if (voiceState !== 'idle') return;

    setVoiceState('listening');
    setPartialTranscript('');

    // If recognition already exists and is ended, restart it
    if (recognitionRef.current && recognitionRef.current.onend) {
      recognitionRef.current.onend();
    }

    // Check if Web Speech API is supported
    const Ctor = (function () {
      if (typeof window === 'undefined') return null;
      const win = window as any;
      return win.SpeechRecognition || win.webkitSpeechRecognition || null;
    })();

    if (!Ctor) {
      // Fallback to typed input
      setVoiceState('idle');
      setShowTypeToggle(true);
      return;
    }

    const recognition = new Ctor();
    recognition.lang = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' }[language];
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    // State flag
    isListeningRef.current = true;

    // Handle recognition results
    recognition.onresult = (event: any) => {
      let interim = '';
      let finalText = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const res = event.results[i];
        if (!res) continue;
        const transcript = res[0]?.transcript || '';
        if (res.isFinal) {
          finalText += transcript;
        } else {
          interim += transcript;
        }
      }

      // Update partial transcript
      setPartialTranscript(finalText || interim);

      // If we have final text, process it
      if (finalText.trim()) {
        handleSpeechFinal(finalText.trim());
        // Stop recognition after final result (will restart automatically via state machine)
        // recognition.stop();
      }

      // Update UI with partial
      if (interim.trim()) {
        // Show live partial
      }
    };

    recognition.onerror = (event: any) => {
      const code = event.error || 'UNKNOWN';
      let friendly = '';

      switch (code) {
        case 'not-allowed':
        case 'service-not-allowed':
          friendly = t('microphone_permission_denied');
          setVoiceState('idle');
          isListeningRef.current = false;
          setShowTypeToggle(true); // Switch to typed input
          break;
        case 'network':
          friendly = t('network_required');
          break;
        case 'no-speech':
          friendly = t('no_speech_detected');
          // Keep listening
          break;
        default:
          friendly = t('voice_input_error');
          setVoiceState('idle');
          isListeningRef.current = false;
      }

      if (friendly) {
        // Show friendly message in conversation
        setConversation((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            role: 'agent',
            text: friendly,
            timestamp: new Date().toLocaleTimeString(),
          },
        ]);
      }
    };

    recognition.onend = () => {
      // Auto-restart recognition when browser ends it
      isListeningRef.current = false;
      if (voiceState === 'listening') {
        // Restart after short delay
        setTimeout(() => {
          if (voiceState === 'listening' && !isSpeakingRef.current) {
            startListening();
          }
        }, 2000);
      }
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
    } catch (e) {
      recognitionRef.current = null;
      setVoiceState('idle');
      isListeningRef.current = false;
      setShowTypeToggle(true); // Switch to typed input
    }
  }, [language, voiceState, t]);

  // --- Stop listening ---

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // Ignore
      }
    }
    isListeningRef.current = false;
    setVoiceState('idle');
    setPartialTranscript('');
  }, []);

  // --- Typed input ---

  const handleTypeInput = useCallback(
    (e: React.FormEvent<HTMLTextAreaElement>) => {
      const value = (e.target as HTMLTextAreaElement).value;
      setPartialTranscript(value);
    },
    []
  );

  const submitTypedInput = useCallback(
    (transcript: string) => {
      setVoiceState('idle');
      setPartialTranscript('');

      const farmerMsg: ConversationMessage = {
        id: Date.now().toString(),
        role: 'farmer',
        text: transcript,
        timestamp: new Date().toLocaleTimeString(),
        asrConfidence: 1,
      };
      setConversation((prev) => [...prev, farmerMsg]);

      // Process the typed input through the state machine
      handleSpeechFinal(transcript);
    },
    [handleSpeechFinal]
  );

  // --- Render ---

  const isDesktop = window.innerWidth >= 1024;

  // Build conversation items
  const conversationItems = getConversationItems();

  // --- Main layout ---

  // Desktop: two columns, mobile: full width with drawer
  const desktopLayout = (
    <div
      className="w-1/4 bg-card p-6 overflow-y-auto border-r border-gray-200 flex flex-col h-screen"
      aria-label="Conversation"
    >
      <h3 className="mb-4 text-sm font-medium text-muted-foreground">
        {t('conversation')}
      </h3>

      <div
        className="flex-1 space-y-3 overflow-y-auto max-h-80"
        aria-live="polite"
        aria-atomic="true"
      >
        {conversationItems}
      </div>

      <div className="mt-6 pt-4 border-t border-gray-200">
        <button
          onClick={() => setVoiceState('idle')}
          className="w-full py-2 rounded bg-secondary/20 text-sm font-medium text-muted-hover hover:bg-secondary/30 mb-2"
          aria-label={t('mute_toggle')}
        >
          {t('mute')}
        </button>

        <button
          onClick={() => setShowTypeToggle(!showTypeToggle)}
          className="w-full py-2 rounded bg-primary/20 text-sm font-medium text-primary hover:bg-primary/30 mb-2"
        >
          {showTypeToggle ? t('type_instead') : t('quick_voice')}
        </button>

        <button
          onClick={() => dispatch(clearConversation())}
          className="w-full py-2 rounded bg-destructive/20 text-sm font-medium text-destructive hover:bg-destructive/30"
          aria-label={t('clear_conversation')}
        >
          {t('clear')}
        </button>
      </div>
    </div>
  );

  const mobileLayout = (
    <div
      className="fixed bottom-0 left-0 right-0 bg-white p-6 shadow-lg transform translate-y-full transition-transform duration-300 ease-out z-50"
      onClick={() => setMobileOpen(false)}
      aria-label="Conversation drawer"
    >
      <h3 className="mb-4 text-sm font-medium text-muted-foreground">{t('conversation')}</h3>
      <div
        className="space-y-3 overflow-y-auto max-h-80"
        aria-live="polite"
        aria-atomic="true"
      >
        {conversationItems}
      </div>

      <div className="mt-6 pt-4 border-t border-gray-200">
        <button
          onClick={() => setMobileOpen(false)}
          className="w-full py-2 rounded bg-primary text-white font-medium mb-2"
          aria-label={t('close')}
        >
          {t('close')}
        </button>

        {showTypeToggle && (
          <div>
            <textarea
              className="w-full p-3 rounded border mb-4 min-h-[100px]"
              placeholder={t('type_message_placeholder')}
              onInput={handleTypeInput}
              value={partialTranscript}
            ></textarea>
            <div className="flex gap-3">
              <button
                onClick={() => submitTypedInput(partialTranscript)}
                className="flex-1 py-2 rounded bg-primary text-white font-medium"
              >
                {t('confirm_calculate')}
              </button>
              <button
                onClick={() => setShowTypeToggle(false)}
                className="py-2 rounded bg-secondary text-sm hover:bg-secondary/90"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        )}
    </div>
  );

  return (
    <div className="min-h-screen voice-page bg-background text-foreground">
      {/* Language chips */}
      <div className="flex flex-wrap gap-2 justify-center py-2">
        <button
          role="tab"
          aria-selected={language === 'en'}
          onClick={() => setLanguage('en')}
          className="px-4 py-2 rounded-md border {language === 'en' ? 'border-primary bg-primary/10 text-white' : 'border-transparent text-foreground'}"
        >
          English
        </button>
        <button
          role="tab"
          aria-selected={language === 'te'}
          onClick={() => setLanguage('te')}
          className="px-4 py-2 rounded-md border {language === 'te' ? 'border-primary bg-primary/10 text-white' : 'border-transparent text-foreground'}"
        >
          తెలుగు
        </button>
        <button
          role="tab"
          aria-selected={language === 'hi'}
          onClick={() => setLanguage('hi')}
          className="px-4 py-2 rounded-md border {language === 'hi' ? 'border-primary bg-primary/10 text-white' : 'border-transparent text-foreground'}"
        >
          हिन्दी
        </button>
      </div>

      {/* Holographic Voice Stage */}
      <div
        className={`relative ${isDesktop ? 'h-64' : 'h-80'} rounded-lg border border-gray-200 ${isDesktop ? 'aspect-square' : ''}`}
        aria-label="Holographic voice interface"
      >
        {/* Canvas for hologram */}
        <canvas
          ref={canvasRef}
          className={`w-full h-full rounded-lg ${isDesktop ? 'aspect-square' : ''}`}
          aria-label="Holographic voice interface"
        />

        {/* State label */}
        <div
          className="absolute top-4 left-4 px-4 py-2 rounded bg-black/70 text-sm text-white"
          aria-live="polite"
        >
          <span role="status" aria-atomic="true">
            {getStateLabel(voiceState)}
          </span>
        </div>

        {/* Orb control - tap to start/stop */}
        <div
          className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-3"
          role="button"
          onClick={() => {
            if (voiceState === 'idle') {
              startListening();
            } else {
              stopListening();
            }
          }}
          aria-label={voiceState === 'idle' ? t('start_voice_conversation') : t('stop_voice_conversation')}
        >
          {voiceState === 'idle' ? (
            <svg
              className="h-6 w-6 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h1v4h-1m1-4h1v4h-1m1-4h1v4h-1m4 4h0m-4 4h12a2 2 0 002-2v-8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
          ) : (
            <svg
              className="h-6 w-6 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          )}
        </div>

        {/* Gradient overlay */}
        <div
          className="absolute inset-0 rounded-lg overflow-hidden"
          aria-hidden="true"
        >
          <div
            className="absolute inset-0 bg-gradient-to-br from-primary via-cyan to-marigold opacity-10"
          />
        </div>
      </div>

      {/* Layout: desktop or mobile */}
      {isDesktop ? desktopLayout : mobileLayout}
    </div>
  );
}