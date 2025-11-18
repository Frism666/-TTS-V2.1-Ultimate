import React, { useState, useEffect, useRef } from 'react';
import { formatTextForTTS, generateSpeech, base64ToWav } from './services/geminiService';
import { Button } from './components/Button';
import { 
  PlayIcon, 
  StopIcon, 
  TrashIcon, 
  DownloadIcon,
  ErrorIcon,
  WandIcon,
  SettingsIcon
} from './components/Icons';

// Expanded Countries List
const COUNTRIES = [
  { code: 'id', name: 'Indonesia', lang: 'Indonesian' },
  { code: 'us', name: 'United States', lang: 'English (US)' },
  { code: 'uk', name: 'United Kingdom', lang: 'English (UK)' },
  { code: 'jp', name: 'Japan', lang: 'Japanese' },
  { code: 'kr', name: 'South Korea', lang: 'Korean' },
  { code: 'cn', name: 'China', lang: 'Chinese (Mandarin)' },
  { code: 'sa', name: 'Saudi Arabia', lang: 'Arabic' },
  { code: 'de', name: 'Germany', lang: 'German' },
  { code: 'fr', name: 'France', lang: 'French' },
  { code: 'es', name: 'Spain', lang: 'Spanish' },
  { code: 'it', name: 'Italy', lang: 'Italian' },
  { code: 'br', name: 'Brazil', lang: 'Portuguese' },
  { code: 'ru', name: 'Russia', lang: 'Russian' },
];

// Voice Presets: Combinations of Voice ID + Default Pitch to create specific characters
const VOICE_PRESETS = {
  "Anak-anak (Kids)": [
    { label: 'Bocah Ceria (Puck)', voice: 'Puck', pitch: 4.0 },
    { label: 'Anak Kalem (Kore High)', voice: 'Kore', pitch: 3.0 },
    { label: 'Anak Laki-laki (Zephyr High)', voice: 'Zephyr', pitch: 3.5 },
  ],
  "Remaja (Teens)": [
    { label: 'Remaja Enerjik (Puck)', voice: 'Puck', pitch: 0.0 },
    { label: 'Gadis Remaja (Kore)', voice: 'Kore', pitch: 1.5 },
    { label: 'Remaja Laki-laki (Zephyr)', voice: 'Zephyr', pitch: 1.0 },
  ],
  "Dewasa (Adults)": [
    { label: 'Wanita Natural (Kore)', voice: 'Kore', pitch: 0.0 },
    { label: 'Wanita Berwibawa (Zephyr)', voice: 'Zephyr', pitch: -0.5 },
    { label: 'Pria Standar (Zephyr)', voice: 'Zephyr', pitch: -1.5 },
    { label: 'Pria Berwibawa (Charon)', voice: 'Charon', pitch: 0.0 },
  ],
  "Orang Tua / Berat (Deep/Old)": [
    { label: 'Bapak-bapak Berat (Fenrir)', voice: 'Fenrir', pitch: 0.0 },
    { label: 'Kakek Bijak (Fenrir Low)', voice: 'Fenrir', pitch: -2.0 },
    { label: 'Narator Film (Charon Deep)', voice: 'Charon', pitch: -3.0 },
  ]
};

const App: React.FC = () => {
  // Settings State
  const [selectedCountry, setSelectedCountry] = useState('id');
  
  // We use a "preset key" to control the dropdown, but the actual generation uses selectedVoice & pitch
  const [presetKey, setPresetKey] = useState<string>('Fenrir|0'); 
  const [selectedVoice, setSelectedVoice] = useState('Fenrir'); 
  const [pitch, setPitch] = useState(0.0); 
  const [speed, setSpeed] = useState(1.0); 

  // Logic State
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processStep, setProcessStep] = useState<string>(''); 
  const [error, setError] = useState<string | null>(null);
  
  // Audio State
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Cleanup audio URL on unmount
  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  // Handle Preset Change
  const handlePresetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    setPresetKey(value);
    
    const [voice, pitchStr] = value.split('|');
    setSelectedVoice(voice);
    setPitch(parseFloat(pitchStr));
  };

  const handleGenerate = async () => {
    if (!inputText.trim()) return;

    setIsProcessing(true);
    setError(null);
    setAudioUrl(null); 

    try {
      // Get Language Name from Code
      const countryObj = COUNTRIES.find(c => c.code === selectedCountry);
      const langName = countryObj ? countryObj.lang : 'English';

      // Step 1: Format Text
      setProcessStep('Formatting text...');
      const formattedResponse = await formatTextForTTS(inputText, langName);
      const cleanText = formattedResponse.replace('[VOICE TEXT]', '').trim();
      
      setInputText(cleanText);

      // Step 2: Generate Audio
      setProcessStep('Generating audio...');
      // Pass speed and pitch parameters
      const base64Audio = await generateSpeech(cleanText, selectedVoice, speed, pitch);
      
      const blob = base64ToWav(base64Audio);
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);

    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setIsProcessing(false);
      setProcessStep('');
    }
  };

  const handlePlay = () => {
    if (audioRef.current) {
      // Apply playback rate for browser-side adjustment if API doesn't fully support it yet
      audioRef.current.playbackRate = speed; 
      audioRef.current.play().catch(e => {
        console.error("Playback failed:", e);
        setError("Playback failed. Try generating again.");
      });
      setIsPlaying(true);
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
    }
  };

  const handleDownload = () => {
    if (audioUrl) {
      const a = document.createElement('a');
      a.href = audioUrl;
      a.download = `tts-${selectedCountry}-${Date.now()}.wav`; 
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 font-sans">
      {/* Hidden Audio Element */}
      {audioUrl && (
        <audio 
          ref={audioRef} 
          src={audioUrl} 
          onEnded={handleAudioEnded}
          onError={(e) => {
            console.error("Audio Element Error:", e);
            setIsPlaying(false);
          }}
        />
      )}

      {/* Main Window */}
      <div className="w-full max-w-md bg-slate-800 rounded-lg shadow-2xl border border-slate-700 overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Title Bar */}
        <div className="bg-slate-900 px-4 py-3 flex items-center justify-between border-b border-slate-700 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500"></div>
            <div className="w-3 h-3 rounded-full bg-yellow-500/20 border border-yellow-500"></div>
            <div className="w-3 h-3 rounded-full bg-green-500/20 border border-green-500"></div>
            <span className="ml-2 text-sm font-medium text-slate-300">TTS V2.1 Ultimate</span>
          </div>
          <SettingsIcon className="text-slate-500" />
        </div>

        <div className="p-5 space-y-4 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-600 scrollbar-track-slate-800">
          
          {/* Section 1: Settings */}
          <fieldset className="border border-slate-600 rounded-md p-3 pt-2 bg-slate-800/50">
            <legend className="text-xs text-blue-400 font-semibold px-2">Pengaturan Suara</legend>
            <div className="space-y-3">
              
              {/* Country Selection */}
              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-4 text-xs text-slate-400">Negara/Bahasa:</label>
                <div className="col-span-8">
                  <select 
                    value={selectedCountry}
                    onChange={(e) => setSelectedCountry(e.target.value)}
                    className="w-full bg-slate-700 text-slate-200 text-xs rounded px-2 py-1.5 border border-slate-600 focus:border-blue-500 focus:outline-none"
                  >
                    {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name} ({c.lang})</option>)}
                  </select>
                </div>
              </div>
              
              {/* Voice Selection (Presets) */}
              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-4 text-xs text-slate-400">Karakter Suara:</label>
                <div className="col-span-8">
                  <select 
                    value={presetKey}
                    onChange={handlePresetChange}
                    className="w-full bg-slate-700 text-slate-200 text-xs rounded px-2 py-1.5 border border-slate-600 focus:border-blue-500 focus:outline-none"
                  >
                    {Object.entries(VOICE_PRESETS).map(([category, presets]) => (
                      <optgroup key={category} label={category} className="bg-slate-800 text-slate-400">
                        {presets.map(p => {
                          const valKey = `${p.voice}|${p.pitch}`;
                          return (
                            <option key={valKey} value={valKey} className="text-white">
                              {p.label}
                            </option>
                          );
                        })}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>

              {/* Pitch Control */}
              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-4 text-xs text-slate-400">Pitch ({pitch.toFixed(1)}):</label>
                <div className="col-span-8 flex items-center gap-2">
                  <input 
                    type="range" 
                    min="-10.0" 
                    max="10.0" 
                    step="0.5"
                    value={pitch}
                    onChange={(e) => setPitch(parseFloat(e.target.value))}
                    className="w-full h-1 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-blue-500"
                  />
                </div>
              </div>

              {/* Speed Control */}
              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-4 text-xs text-slate-400">Kecepatan ({speed}x):</label>
                <div className="col-span-8 flex items-center gap-2">
                  <input 
                    type="range" 
                    min="0.5" 
                    max="2.0" 
                    step="0.1"
                    value={speed}
                    onChange={(e) => setSpeed(parseFloat(e.target.value))}
                    className="w-full h-1 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-blue-500"
                  />
                </div>
              </div>
            </div>
          </fieldset>

          {/* Section 2: Input */}
          <fieldset className="border border-slate-600 rounded-md p-3 pt-2 flex flex-col gap-2 min-h-[200px]">
            <legend className="text-xs text-blue-400 font-semibold px-2">Input Teks</legend>
            <div className="relative flex-grow">
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                className="w-full h-full bg-transparent text-slate-200 text-sm leading-relaxed resize-none focus:outline-none placeholder:text-slate-600 font-mono"
                placeholder="Ketik atau tempel teks di sini..."
              />
              {/* Floating Clear Button */}
              {inputText && !isProcessing && (
                <button 
                  onClick={() => {
                    setInputText('');
                    setAudioUrl(null);
                  }}
                  className="absolute top-0 right-0 p-1 text-slate-500 hover:text-red-400 transition-colors"
                  title="Clear text"
                >
                  <TrashIcon />
                </button>
              )}
            </div>
            <div className="border-t border-slate-700 pt-2 flex justify-between text-[10px] text-slate-500 uppercase tracking-wider">
              <span>{inputText.length} Karakter</span>
              {isProcessing && <span className="text-blue-400 animate-pulse">{processStep}</span>}
            </div>
          </fieldset>

          {/* Main Action Button */}
          <Button 
            onClick={handleGenerate}
            isLoading={isProcessing}
            disabled={!inputText.trim()}
            className="w-full py-3 text-sm font-bold uppercase tracking-wide shadow-lg shadow-blue-900/20 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600"
            variant="primary"
            icon={<WandIcon />}
          >
            {isProcessing ? processStep || 'Processing...' : 'Generate Audio'}
          </Button>
          
          {error && (
            <div className="bg-red-900/20 border border-red-900/50 rounded p-3 flex items-center gap-2 text-red-400 text-xs">
              <ErrorIcon size={16} />
              <span>{error}</span>
            </div>
          )}

          {/* Section 3: Audio Control */}
          <fieldset className="border border-slate-600 rounded-md p-3 pt-2 bg-slate-800/30">
            <legend className="text-xs text-blue-400 font-semibold px-2">Player</legend>
            <div className="flex items-center gap-2">
              <Button 
                variant="primary" 
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 border-none"
                onClick={handlePlay}
                disabled={!audioUrl}
                icon={<PlayIcon />}
              >
                Play
              </Button>
              <Button 
                variant="secondary" 
                className="w-12 px-0 flex items-center justify-center"
                onClick={handleStop}
                disabled={!audioUrl || !isPlaying}
              >
                <StopIcon />
              </Button>
              <Button 
                variant="secondary"
                className="flex-1 border-slate-600 hover:border-slate-500 text-slate-300"
                onClick={handleDownload}
                disabled={!audioUrl}
                icon={<DownloadIcon />}
              >
                Save .WAV
              </Button>
            </div>
          </fieldset>

        </div>
      </div>
    </div>
  );
};

export default App;