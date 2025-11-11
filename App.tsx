import React, { useState, useCallback, useEffect } from 'react';
import * as pdfjs from 'pdfjs-dist';
// Fix: The `TextItem` type is not exported from the root of `pdfjs-dist`. It must be imported from its specific type definition path to resolve the module error.
import type { TextItem as PdfjsTextItem } from 'pdfjs-dist/types/src/display/api';
import mammoth from 'mammoth';
import { Header } from './components/Header';
import { FileUpload } from './components/FileUpload';
import { PasteText } from './components/PasteText';
import { SummaryOptions } from './components/SummaryOptions';
import { SummaryDisplay } from './components/SummaryDisplay';
import { Loader } from './components/Loader';
import { ErrorDisplay } from './components/ErrorDisplay';
import { summarizeText } from './services/geminiService';
import { SummaryLength, User } from './types';
import { SparklesIcon } from './components/icons/SparklesIcon';
import { UploadIcon } from './components/icons/UploadIcon';
import { ClipboardIcon } from './components/icons/ClipboardIcon';
import { BrainCircuitIcon } from './components/icons/BrainCircuitIcon';
import { ApiKeyModal } from './components/ApiKeyModal';

// Configure PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.worker.min.mjs`;

// Add to window type for Google Sign-In
declare global {
  interface Window {
    google: any;
  }
}

type Tab = 'upload' | 'paste';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('upload');
  const [originalText, setOriginalText] = useState<string>('');
  const [pastedText, setPastedText] = useState<string>('');
  const [summary, setSummary] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [summaryLength, setSummaryLength] = useState<SummaryLength>(SummaryLength.MEDIUM);
  const [outputLanguage, setOutputLanguage] = useState<string>('Tiếng Việt');
  const [user, setUser] = useState<User | null>(null);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [apiKeyError, setApiKeyError] = useState<string | null>(null);
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState<boolean>(false);

  // Effect to check for stored API key on mount
  useEffect(() => {
    const storedKey = localStorage.getItem('gemini-api-key');
    if (storedKey) {
      setApiKey(storedKey);
      setIsApiKeyModalOpen(false);
    } else {
      setIsApiKeyModalOpen(true);
    }
  }, []);

  const handleLogin = useCallback((response: any) => {
    try {
      const idToken = response.credential;
      const userObject = JSON.parse(atob(idToken.split('.')[1]));
      const newUser: User = {
        name: userObject.name,
        email: userObject.email,
        picture: userObject.picture,
      };
      setUser(newUser);
      localStorage.setItem('user', JSON.stringify(newUser));
    } catch (error) {
      console.error("Error decoding JWT or setting user:", error);
      setError("Đã xảy ra lỗi khi đăng nhập.");
    }
  }, []);

  const handleLogout = useCallback(() => {
    if (window.google) {
      window.google.accounts.id.disableAutoSelect();
    }
    setUser(null);
    localStorage.removeItem('user');
  }, []);

  // Effect to manage the Google Sign-In button rendering based on login state
  useEffect(() => {
    if (!user) {
      const scriptLoadCheck = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(scriptLoadCheck);
          const signInButton = document.getElementById('google-signin-button');
          if (signInButton) {
            try {
              window.google.accounts.id.initialize({
                // The GOOGLE_CLIENT_ID must be configured in the environment variables.
                client_id: process.env.GOOGLE_CLIENT_ID,
                callback: handleLogin,
              });
              window.google.accounts.id.renderButton(
                signInButton,
                { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', logo_alignment: 'left', locale: 'vi' }
              );
            } catch (e) {
              console.error("Error rendering Google Sign-In button:", e);
              // Clean up the placeholder if the button fails to render
              signInButton.innerHTML = "Không thể tải Đăng nhập.";
            }
          }
        }
      }, 100);

      return () => clearInterval(scriptLoadCheck);
    }
  }, [user, handleLogin]);

  // Effect to check for a stored user on initial mount
  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem('user');
      }
    }
  }, []);


  const handleFileSelect = async (file: File) => {
    setError(null);
    setSummary('');
    setOriginalText('');
    setFileName(null);
    setActiveTab('upload');

    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    const supportedExtensions = ['txt', 'pdf', 'docx', 'doc'];

    if (!fileExtension || !supportedExtensions.includes(fileExtension)) {
      setError('Loại tệp không được hỗ trợ. Vui lòng tải lên tệp PDF, DOCX, DOC, hoặc .txt.');
      return;
    }

    setIsParsing(true);
    try {
      let text = '';
      if (fileExtension === 'pdf') {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
        let pdfText = '';
        const yTolerance = 5; // Pixels to consider text on the same line

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          
          // Fix: Use the imported PdfjsTextItem type and remove the local, incomplete type definition.
          // This ensures correct type narrowing and resolves property access errors.
          const items = textContent.items.filter(
            (item): item is PdfjsTextItem => 'str' in item && item.str.trim().length > 0
          );

          if (items.length === 0) continue;

          // Group items into lines based on their Y-coordinate
          // Fix: Update Map to use the correct PdfjsTextItem type.
          const lines = new Map<number, PdfjsTextItem[]>();
          
          for (const item of items) {
            // Find a line to append to, within the tolerance
            let foundLine = false;
            for (const y of lines.keys()) {
              if (Math.abs(y - item.transform[5]) < yTolerance) {
                lines.get(y)!.push(item);
                foundLine = true;
                break;
              }
            }
            if (!foundLine) {
              lines.set(item.transform[5], [item]);
            }
          }

          // Sort lines by Y-coordinate (top to bottom)
          const sortedLines = Array.from(lines.entries()).sort((a, b) => b[0] - a[0]);

          // For each line, sort items by X-coordinate (left to right) and join
          const pageContent = sortedLines.map(([, lineItems]) => {
            lineItems.sort((a, b) => a.transform[4] - b.transform[4]);
            return lineItems.map(item => item.str).join('');
          }).join('\n'); // Join lines with a newline

          pdfText += pageContent + '\n\n';
        }
        text = pdfText;

      } else if (fileExtension === 'docx' || fileExtension === 'doc') {
        const arrayBuffer = await file.arrayBuffer();
        try {
            const result = await mammoth.extractRawText({ arrayBuffer });
            text = result.value;
        } catch (mammothError) {
            console.error("Mammoth parsing error:", mammothError);
            if (fileExtension === 'doc') {
                throw new Error('Tệp ".doc" không được hỗ trợ trực tiếp. Vui lòng lưu tệp của bạn dưới dạng ".docx" và thử lại.');
            }
            // Re-throw for actual .docx errors, so the generic error handler can catch it.
            throw mammothError;
        }
      } else {
        text = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.onerror = () => reject(new Error('Không thể đọc tệp văn bản.'));
          reader.readAsText(file);
        });
      }
      setOriginalText(text);
      setFileName(file.name);
    } catch (err) {
      console.error("File parsing error:", err);
      setError(err instanceof Error ? `Lỗi phân tích tệp: ${err.message}` : 'Đã xảy ra lỗi không xác định khi phân tích tệp.');
    } finally {
      setIsParsing(false);
    }
  };

  const handlePastedTextChange = (text: string) => {
    setPastedText(text);
    setActiveTab('paste');
  };

  const handleApiKeySubmit = (key: string) => {
    localStorage.setItem('gemini-api-key', key);
    setApiKey(key);
    setApiKeyError(null);
    setIsApiKeyModalOpen(false);
  };
  
  const handleApiKeyError = () => {
    localStorage.removeItem('gemini-api-key');
    setApiKey(null);
    setApiKeyError("Khóa API không hợp lệ hoặc đã bị thu hồi. Vui lòng thử lại.");
    setIsApiKeyModalOpen(true);
  };
  
  const handleChangeApiKey = () => {
    setApiKeyError(null); // Clear previous errors when opening
    setIsApiKeyModalOpen(true);
  };

  const handleSubmit = useCallback(async () => {
    if (!apiKey) {
      setError('Vui lòng nhập Khóa API Gemini của bạn để tiếp tục.');
      setIsApiKeyModalOpen(true);
      return;
    }
    const textToSummarize = activeTab === 'upload' ? originalText : pastedText;

    if (!textToSummarize) {
      setError('Không có văn bản để tóm tắt. Vui lòng cung cấp nội dung trong tab đang hoạt động.');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    setSummary('');

    try {
      const result = await summarizeText(textToSummarize, summaryLength, outputLanguage, apiKey);
      setSummary(result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Đã xảy ra lỗi không xác định.';
      if (errorMessage.toLowerCase().includes('api key')) {
        handleApiKeyError();
      } else {
        setError(errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, originalText, pastedText, summaryLength, outputLanguage, apiKey]);

  const handleReset = () => {
    setActiveTab('upload');
    setOriginalText('');
    setPastedText('');
    setSummary('');
    setIsLoading(false);
    setIsParsing(false);
    setError(null);
    setFileName(null);
    setSummaryLength(SummaryLength.MEDIUM);
    setOutputLanguage('Tiếng Việt');
    const fileInput = document.getElementById('dropzone-file') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  };

  const hasContent = (activeTab === 'upload' && !!originalText) || (activeTab === 'paste' && !!pastedText);

  return (
    <div className="min-h-screen bg-sky-100 text-slate-800 font-sans">
      {isApiKeyModalOpen && (
        <ApiKeyModal 
          onApiKeySubmit={handleApiKeySubmit} 
          error={apiKeyError} 
          currentApiKey={apiKey}
          onCancel={() => setIsApiKeyModalOpen(false)}
        />
      )}
      <div className={isApiKeyModalOpen ? 'blur-sm pointer-events-none' : ''}>
        <Header 
          onReset={handleReset} 
          user={user} 
          onLogout={handleLogout} 
          onChangeApiKey={handleChangeApiKey} 
          hasApiKey={!!apiKey}
        />
        <main className="container mx-auto px-4 py-8 md:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            {/* Left Column: Inputs and Configuration */}
            <div className="lg:col-span-2 flex flex-col gap-8">
              <div className="bg-white/60 p-6 rounded-2xl shadow-lg border border-slate-200">
                <h2 className="text-xl font-semibold mb-4 text-sky-600">1. Cung cấp văn bản</h2>
                
                <div className="flex border-b border-slate-300 mb-6" role="tablist" aria-label="Phương thức nhập văn bản">
                  <TabButton
                    label="Tải tệp lên"
                    icon={<UploadIcon className="w-5 h-5 mr-2" />}
                    isActive={activeTab === 'upload'}
                    onClick={() => setActiveTab('upload')}
                    controls="upload-panel"
                  />
                  <TabButton
                    label="Dán văn bản"
                    icon={<ClipboardIcon className="w-5 h-5 mr-2" />}
                    isActive={activeTab === 'paste'}
                    onClick={() => setActiveTab('paste')}
                    controls="paste-panel"
                  />
                </div>

                <div>
                  <div id="upload-panel" role="tabpanel" tabIndex={activeTab === 'upload' ? 0 : -1} hidden={activeTab !== 'upload'}>
                    <FileUpload onFileSelect={handleFileSelect} fileName={fileName} disabled={isLoading} isParsing={isParsing} />
                  </div>
                  <div id="paste-panel" role="tabpanel" tabIndex={activeTab === 'paste' ? 0 : -1} hidden={activeTab !== 'paste'}>
                    <PasteText pastedText={pastedText} onTextChange={handlePastedTextChange} disabled={isLoading || isParsing} />
                  </div>
                </div>
              </div>
              
              <div className="bg-white/60 p-6 rounded-2xl shadow-lg border border-slate-200">
                <h2 className="text-xl font-semibold mb-4 text-sky-600">2. Cấu hình tóm tắt</h2>
                <SummaryOptions
                  summaryLength={summaryLength}
                  setSummaryLength={setSummaryLength}
                  outputLanguage={outputLanguage}
                  setOutputLanguage={setOutputLanguage}
                  disabled={isLoading}
                />
              </div>

              <div className="flex justify-center">
                <button
                  onClick={handleSubmit}
                  disabled={isLoading || !hasContent}
                  className="flex items-center justify-center gap-2 w-full max-w-xs px-6 py-3 bg-sky-600 text-white font-bold rounded-lg shadow-md hover:bg-sky-500 disabled:bg-slate-400 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 disabled:scale-100"
                >
                  {isLoading ? (
                    <>
                      <Loader />
                      <span>Đang tạo...</span>
                    </>
                  ) : (
                    <>
                      <SparklesIcon className="w-5 h-5" />
                      <span>Tóm tắt văn bản</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            
            {/* Right Column: Display Area */}
            <div className="lg:col-span-3">
              <div className="sticky top-28">
                {isLoading && (
                  <div className="bg-white/60 p-6 rounded-2xl shadow-lg border border-slate-200 h-full flex flex-col justify-center items-center text-center min-h-[400px]">
                    <Loader />
                    <p className="mt-4 text-slate-600 animate-pulse">AI đang làm việc... Vui lòng đợi trong giây lát.</p>
                    <p className="mt-2 text-sm text-slate-500">Quá trình này có thể mất một chút thời gian.</p>
                  </div>
                )}

                {!isLoading && error && <ErrorDisplay message={error} />}

                {!isLoading && summary && <SummaryDisplay summary={summary} apiKey={apiKey} onApiKeyError={handleApiKeyError}/>}
                
                {!isLoading && !summary && !error && (
                  <div className="bg-white/60 p-6 rounded-2xl shadow-lg border border-slate-200 h-full flex flex-col justify-center items-center text-center min-h-[400px]">
                    <BrainCircuitIcon className="w-16 h-16 text-slate-400 mb-4" />
                    <h3 className="text-xl font-semibold text-slate-600">Bản tóm tắt sẽ xuất hiện ở đây</h3>
                    <p className="text-slate-500 mt-2 max-w-sm">Cung cấp văn bản và cấu hình ở bên trái, sau đó nhấn "Tóm tắt văn bản" để bắt đầu.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

const TabButton: React.FC<{
  label: string;
  icon: React.ReactNode;
  isActive: boolean;
  onClick: () => void;
  controls: string;
}> = ({ label, icon, isActive, onClick, controls }) => {
    const activeClasses = "border-sky-500 text-sky-600";
    const inactiveClasses = "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300";
    return (
        <button
            onClick={onClick}
            className={`flex items-center justify-center px-4 py-2 -mb-px text-sm font-medium border-b-2 transition-colors duration-200 ${isActive ? activeClasses : inactiveClasses}`}
            aria-selected={isActive}
            role="tab"
            aria-controls={controls}
        >
            {icon}
            {label}
        </button>
    )
}

export default App;
