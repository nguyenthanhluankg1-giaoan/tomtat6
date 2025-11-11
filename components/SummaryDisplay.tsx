import React, { useState, useRef, useEffect } from 'react';
import { generateSpeech } from '../services/geminiService';
import { ClipboardIcon } from './icons/ClipboardIcon';
import { CheckIcon } from './icons/CheckIcon';
import { SpeakerIcon } from './icons/SpeakerIcon';
import { StopCircleIcon } from './icons/StopCircleIcon';
import { Loader } from './Loader';

// Audio decoding functions based on Gemini API guidelines
function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}


interface SummaryDisplayProps {
  summary: string;
  apiKey: string | null;
  onApiKeyError: () => void;
}

export const SummaryDisplay: React.FC<SummaryDisplayProps> = ({ summary, apiKey, onApiKeyError }) => {
  const [copied, setCopied] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);

  // Clean up audio resources when component unmounts or summary changes
  useEffect(() => {
    return () => {
      audioSourceRef.current?.stop();
      audioContextRef.current?.close();
    };
  }, [summary]);

  const handleCopy = () => {
    navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleListen = async () => {
    if (isPlaying) {
      audioSourceRef.current?.stop();
      setIsPlaying(false);
      return;
    }

    if (!apiKey) {
      setAudioError("Không tìm thấy khóa API để tạo giọng nói.");
      return;
    }

    setIsGeneratingAudio(true);
    setAudioError(null);

    try {
      const base64Audio = await generateSpeech(summary, apiKey);
      
      // Initialize AudioContext - 24000 sample rate is required for the TTS model
      if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        // Fix: Cast window to any to support webkitAudioContext for older browsers without TypeScript errors.
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      const audioContext = audioContextRef.current;

      const audioBytes = decode(base64Audio);
      const audioBuffer = await decodeAudioData(audioBytes, audioContext, 24000, 1);
      
      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContext.destination);
      source.start();

      source.onended = () => {
        setIsPlaying(false);
        audioSourceRef.current = null;
      };

      audioSourceRef.current = source;
      setIsPlaying(true);

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Đã xảy ra lỗi không xác định.';
      if (errorMessage.toLowerCase().includes('api key')) {
        onApiKeyError();
      } else {
        setAudioError(errorMessage);
      }
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  const formattedSummary = summary
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .split('\n')
    .map(line => line.trim())
    .map(line => {
      if (line.startsWith('* ') || line.startsWith('- ')) {
        return `<li>${line.substring(2)}</li>`;
      }
      return line ? `<p>${line}</p>` : '';
    })
    .join('')
    .replace(/<\/li><li>/g, '</li><li>') 
    .replace(/(<li>.*<\/li>)+/g, '<ul>$1</ul>');


  return (
    <div className="bg-white/60 p-6 rounded-2xl shadow-lg border border-slate-200 animate-fade-in max-h-[calc(100vh-10rem)] overflow-y-auto">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold text-sky-600">Tóm tắt của bạn</h2>
        <div className="flex items-center gap-2">
           <button
            onClick={handleListen}
            className="flex items-center gap-2 px-3 py-1.5 text-sm bg-slate-200 hover:bg-slate-300 rounded-md transition-colors duration-200 text-slate-700 disabled:opacity-50"
            aria-label="Nghe tóm tắt"
            disabled={isGeneratingAudio}
          >
            {isGeneratingAudio ? (
              <>
                <Loader />
                <span>Đang tạo...</span>
              </>
            ) : isPlaying ? (
               <>
                <StopCircleIcon className="w-4 h-4" />
                <span>Dừng</span>
              </>
            ) : (
              <>
                <SpeakerIcon className="w-4 h-4" />
                <span>Nghe</span>
              </>
            )}
          </button>
          <button
            onClick={handleCopy}
            className="flex items-center gap-2 px-3 py-1.5 text-sm bg-slate-200 hover:bg-slate-300 rounded-md transition-colors duration-200 text-slate-700 disabled:opacity-50"
            aria-label="Sao chép tóm tắt vào bộ nhớ tạm"
            disabled={copied}
          >
            {copied ? (
              <>
                <CheckIcon className="w-4 h-4 text-green-500" />
                <span className="text-green-600">Đã sao chép!</span>
              </>
            ) : (
              <>
                <ClipboardIcon className="w-4 h-4" />
                <span>Sao chép</span>
              </>
            )}
          </button>
        </div>
      </div>
       {audioError && <p className="text-sm text-red-500 mb-4">Lỗi âm thanh: {audioError}</p>}
      <div 
        className="summary-content text-slate-700 whitespace-pre-wrap"
        dangerouslySetInnerHTML={{ __html: formattedSummary }}
      >
      </div>
      <style>{`
        .animate-fade-in {
          animation: fadeIn 0.5s ease-in-out;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .summary-content > * + * {
            margin-top: 1rem;
        }
        .summary-content ul {
            list-style-type: disc;
            padding-left: 1.5rem;
        }
        .summary-content ul li {
            margin-bottom: 0.5rem;
        }
        .summary-content strong {
            font-weight: 600;
        }
      `}</style>
    </div>
  );
};