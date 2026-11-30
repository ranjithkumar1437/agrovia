import React, { useReducer } from 'react';
import { useTranslation } from 'react-i18next';
import { SupportedLanguage } from '@mandimitra/shared';

type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface ConversationMessage {
  id: string;
  role: 'farmer' | 'agent';
  text: string;
  timestamp: string;
  language?: SupportedLanguage;
}

type VoicePageAction =
  | { type: 'set_state'; payload: Partial<VoicePageState> }
  | { type: 'set_language'; payload: SupportedLanguage }
  | { type: 'start_listening' }
  | { type: 'stop_listening' }
  | { type: 'process_input'; payload: string };

interface VoicePageState {
  voiceState: VoiceState;
  language: SupportedLanguage;
  messages: ConversationMessage[];
  isListening: boolean;
  partialTranscript: string;
}

const voiceReducer = (
  state: VoicePageState,
  action: VoicePageAction,
): VoicePageState => {
  switch (action.type) {
    case 'set_state':
      return { ...state, ...action.payload };
    case 'set_language':
      return { ...state, language: action.payload };
    case 'start_listening':
      return { ...state, voiceState: 'listening', isListening: true };
    case 'stop_listening':
      return { ...state, voiceState: 'idle', isListening: false };
    case 'process_input': {
      const newMsg: ConversationMessage = {
        id: Date.now().toString(),
        role: 'farmer',
        text: action.payload,
        timestamp: new Date().toISOString(),
      };
      return {
        ...state,
        messages: state.messages.concat([newMsg]),
      };
    }
    default:
      return state;
  }
};

function ConversationPanel({ messages }: { messages: ConversationMessage[] }) {
  return (
    <div className="w-80 h-[540px] bg-slate-950/80 border-r border-slate-800/90 shadow-xl p-4">
      <div className="flex items-between border-b border-slate-800/80 pb-3">
        <h3 className="text-sm font-medium text-slate-200">Conversation</h3>
      </div>
      <div className="h-[500px] overflow-y-auto space-y-3">
        {messages.length === 0 ? (
          <p className="text-sm text-slate-400 text-center">Start listening or type a message</p>
        ) : (
          <div>{messages.map((msg) => (
            <div key={msg.id} className="flex items-start gap-3 p-2 rounded bg-slate-900/50">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center mr-3">
                {msg.role === 'farmer' ? 'F' : 'A'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm rounded bg-primary/10 p-1 break-words">{msg.text}</p>
                <span className="text-xs text-slate-500 ml-auto">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>
          ))}</div>
        )}
      </div>
    </div>
  );
}

export function VoicePage() {
  const { t } = useTranslation();

  const [state, dispatch] = useReducer(voiceReducer, {
    voiceState: 'idle',
    language: 'en' as SupportedLanguage,
    messages: [] as ConversationMessage[],
    isListening: false,
    partialTranscript: '',
  });

  // Handle language change
  const handleLanguageChange = (lang: SupportedLanguage) => {
    dispatch({ type: 'set_language', payload: lang });
  };

  // Start/stop listening
  const startListening = () => dispatch({ type: 'start_listening' });
  const stopListening = () => dispatch({ type: 'stop_listening' });

  // Process input simply
  const processInput = (text: string) => {
    dispatch({ type: 'process_input', payload: text });

    const lower = text.trim().toLowerCase();

    if (/^(hello|hi|namaskaram|vanakkam|hey)$/i.test(lower)) {
      setTimeout(() => {
        dispatch({ type: 'set_state', payload: { voiceState: 'idle' } });
      }, 500);
      return;
    }

    if (/^yes|yeah|sure|ok$/i.test(lower) || /^haan|bilkul|thekku$/i.test(lower)) {
      dispatch({
        type: 'set_state',
        payload: {
          messages: state.messages.concat([
            { id: `${state.messages.length}-1`, role: 'agent', text: 'Thank you!', timestamp: new Date().toISOString(), language: state.language },
          ]),
        },
      });
      return;
    }

    dispatch({
      type: 'set_state',
      payload: {
        messages: state.messages.concat([
          { id: `${state.messages.length}-1`, role: 'agent', text: 'Say "hello" to start.', timestamp: new Date().toISOString(), language: state.language },
        ]),
      },
    });
  };

  // --- Render ---

  const isDesktop = window.innerWidth >= 1024;

  // Language chips
  const languageChips = (
    <div className="flex flex-wrap gap-2 justify-center py-2">
      <button
        role="tab"
        aria-selected={state.language === 'en'}
        onClick={() => handleLanguageChange('en')}
        className={state.language === 'en'
          ? 'px-4 py-2 rounded-md border border-primary bg-primary/10 text-white'
          : 'px-4 py-2 rounded-md border border-transparent text-foreground'}
      >
        English
      </button>
      <button
        role="tab"
        aria-selected={state.language === 'te'}
        onClick={() => handleLanguageChange('te')}
        className={state.language === 'te'
          ? 'px-4 py-2 rounded-md border border-primary bg-primary/10 text-white'
          : 'px-4 py-2 rounded-md border border-transparent text-foreground'}
      >
        à°¤à±†à°²à±à°—à±
      </button>
      <button
        role="tab"
        aria-selected={state.language === 'hi'}
        onClick={() => handleLanguageChange('hi')}
        className={state.language === 'hi'
          ? 'px-4 py-2 rounded-md border border-primary bg-primary/10 text-white'
          : 'px-4 py-2 rounded-md border border-transparent text-foreground'}
      >
        à¤¹à¤¿à¤¨à¥à¤¦à¥€
      </button>
    </div>
  );

  // Orb
  const orb = <span className="text-3xl">ðŸŽ¤</span>;

  // Conversation panel
  const conversation = <ConversationPanel messages={state.messages} />;

  // Typed composer
  const composer = (
    <div className="mt-4 pt-4 border-t border-slate-800/80">
      <textarea
        className="w-full p-3 rounded border bg-slate-900/50 mb-3"
        placeholder="Type a message..."
        onInput={(e) => dispatch({ type: 'set_state', payload: { partialTranscript: (e.target as HTMLTextAreaElement).value } })}
        value={state.partialTranscript}
      />
      <button
        onClick={() => processInput(state.partialTranscript)}
        className="w-full py-2 rounded bg-primary text-white font-medium"
      >
        Send
      </button>
    </div>
  );

  return (
    <div className="min-h-screen voice-page bg-background text-foreground">
      {languageChips}
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6">
        {isDesktop ? conversation : null}
        {orb}
      </div>
      {!isDesktop ? conversation : null}
      {composer}
    </div>
  );
}
