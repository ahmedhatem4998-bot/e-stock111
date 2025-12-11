
import React, { useState, useEffect, useRef } from 'react';
import { db } from '../services/db';
import { KBItem, ChatLog, Feedback, KnowledgeSnippet } from '../types';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

interface AdminDashboardProps {
  isDarkMode?: boolean;
  toggleTheme?: () => void;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ isDarkMode, toggleTheme }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Password Reset State
  const [isResetMode, setIsResetMode] = useState(false);
  const [resetKey, setResetKey] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStatus, setResetStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const [activeTab, setActiveTab] = useState<'analytics' | 'history' | 'upload'>('analytics');
  const [kbItems, setKbItems] = useState<KBItem[]>([]);
  const [logs, setLogs] = useState<ChatLog[]>([]);
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [docsCount, setDocsCount] = useState<number>(0);
  
  // Knowledge Snippet State
  const [snippets, setSnippets] = useState<KnowledgeSnippet[]>([]);
  const [snippetText, setSnippetText] = useState('');
  const [snippetImage, setSnippetImage] = useState<string | null>(null);
  
  // PDF Upload State
  const [pdfDescription, setPdfDescription] = useState('');
  const [pdfUploading, setPdfUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [uploadProgressPercent, setUploadProgressPercent] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isAuthenticated) {
      refreshData();
    }
  }, [isAuthenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const adminPass = await db.getAdminPassword();
    if (passwordInput === adminPass) {
      setIsAuthenticated(true);
      setErrorMsg('');
    } else {
      setErrorMsg('كلمة المرور غير صحيحة');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    // For this demo, we use a hardcoded recovery key: 'admin-recovery'
    if (resetKey.trim() === 'admin-recovery') {
        if (newPassword.length < 4) {
            setResetStatus('error');
            setErrorMsg('كلمة المرور يجب أن تكون 4 أحرف على الأقل');
            return;
        }
        await db.saveAdminPassword(newPassword);
        setResetStatus('success');
        setErrorMsg('تم تغيير كلمة المرور بنجاح! جاري التحويل...');
        
        // Reset and switch back to login after delay
        setTimeout(() => {
            setIsResetMode(false);
            setResetStatus('idle');
            setErrorMsg('');
            setResetKey('');
            setNewPassword('');
            setPasswordInput('');
        }, 1500);
    } else {
        setResetStatus('error');
        setErrorMsg('مفتاح الاستعادة غير صحيح');
    }
  };

  const refreshData = async () => {
    // Fetch data asynchronously
    const kb = await db.getKB();
    const l = await db.getLogs();
    const f = await db.getFeedback();
    const d = await db.getDocs();
    const s = await db.getSnippets();
    
    setKbItems(kb);
    setLogs(l);
    setFeedback(f);
    setDocsCount(d ? d.length : 0);
    setSnippets(s);
  };

  // --- Snippet Image Handler ---
  const handleSnippetImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          if (file.size > 1024 * 1024) { // 1MB limit check
              alert("حجم الصورة كبير جداً، يرجى اختيار صورة أصغر من 1 ميجابايت.");
              return;
          }
          const reader = new FileReader();
          reader.onloadend = () => {
              setSnippetImage(reader.result as string);
          };
          reader.readAsDataURL(file);
      }
  };

  const handleAddSnippet = async () => {
      if (!snippetText.trim()) return;
      
      const newSnippet: KnowledgeSnippet = {
          id: Date.now().toString(),
          content: snippetText,
          imageUrl: snippetImage || undefined,
          timestamp: Date.now()
      };
      
      await db.addSnippet(newSnippet);
      setSnippets([newSnippet, ...snippets]);
      setSnippetText('');
      setSnippetImage(null);
      if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const handleDeleteSnippet = async (id: string) => {
      if (window.confirm('هل أنت متأكد من حذف هذه المعلومة؟')) {
          await db.deleteSnippet(id);
          setSnippets(snippets.filter(s => s.id !== id));
      }
  };

  // --- PDF Handler ---
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset states
    setUploadError(null);
    setUploadSuccess(false);
    setUploadProgressPercent(0);

    if (file.type !== 'application/pdf') {
        setUploadError('عفواً، الملف المختار ليس PDF. يرجى اختيار ملف بصيغة PDF.');
        return;
    }

    if (!pdfDescription.trim()) {
        setUploadError('يرجى إدخال وصف للملف أولاً لتسهيل استرجاع المعلومات.');
        if (pdfInputRef.current) pdfInputRef.current.value = '';
        return;
    }

    setPdfUploading(true);
    setUploadProgress('جاري تهيئة المكتبة...');

    try {
        // Access pdfjsLib from window
        const pdfjsLib = (window as any).pdfjsLib;
        
        if (!pdfjsLib) {
            throw new Error('مكتبة PDF غير متوفرة بعد. يرجى الانتظار قليلاً أو تحديث الصفحة.');
        }

        // Ensure worker is set
        if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
             pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        }

        setUploadProgress('جاري قراءة الملف...');
        const arrayBuffer = await file.arrayBuffer();
        
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        
        let fullText = '';
        const totalPages = pdf.numPages;

        for (let i = 1; i <= totalPages; i++) {
            const percent = Math.round((i / totalPages) * 100);
            setUploadProgressPercent(percent);
            setUploadProgress(`جاري معالجة صفحة ${i} من ${totalPages}...`);
            
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map((item: any) => item.str).join(' ');
            fullText += `\n--- الصفحة ${i} ---\n${pageText}\n`;
        }
        
        setUploadProgress('جاري حفظ البيانات...');
        
        const existingDocs = await db.getDocs();
        // Check if total size would be too large for typical localStorage
        if (existingDocs.length + fullText.length > 2000000) { // ~2MB soft limit warning
             if (!window.confirm("حجم البيانات أصبح كبيراً جداً وقد يؤثر على أداء المتصفح. هل تريد الاستمرار؟")) {
                 throw new Error("تم إلغاء العملية بواسطة المستخدم.");
             }
        }

        const newDocEntry = `\n\n=== ملف جديد: ${pdfDescription} (تاريخ: ${new Date().toLocaleDateString('ar-EG')}) ===\n${fullText}`;
        
        await db.saveDocs(existingDocs + newDocEntry);
        setDocsCount((existingDocs + newDocEntry).length);
        
        setUploadSuccess(true);
        setPdfDescription('');
        
        // Auto hide success message after 5 seconds
        setTimeout(() => setUploadSuccess(false), 5000);

    } catch (error: any) {
        console.error("PDF Error", error);
        setUploadError(`حدث خطأ أثناء المعالجة: ${error.message || 'خطأ غير معروف'}`);
    } finally {
        setPdfUploading(false);
        setUploadProgress('');
        setUploadProgressPercent(0);
        if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const handleClearDocs = async () => {
      if(window.confirm('⚠️ تحذير هام:\n\nهل أنت متأكد من حذف كل ملفات PDF والبيانات الإضافية؟\nسيتم استعادة وضع المصنع فقط.\n\nلا يمكن التراجع عن هذه الخطوة.')) {
          const defaultLength = await db.resetDocs();
          setDocsCount(defaultLength);
          alert('✅ تم حذف البيانات الإضافية واستعادة الذاكرة الأصلية بنجاح.');
      }
  };

  // --- Export Functions ---
  const downloadCSV = (data: any[], filename: string) => {
    if (!data.length) {
        alert('لا توجد بيانات للتصدير');
        return;
    }

    // Get headers
    const headers = Object.keys(data[0]);
    
    // Convert to CSV string with BOM for Arabic support
    const csvContent = [
        headers.join(','),
        ...data.map(row => headers.map(fieldName => {
            let cell = row[fieldName] === null || row[fieldName] === undefined ? '' : row[fieldName].toString();
            // Escape quotes and wrap in quotes if contains comma or newline
            if (cell.search(/("|,|\n)/g) >= 0) {
                cell = `"${cell.replace(/"/g, '""')}"`;
            }
            return cell;
        }).join(','))
    ].join('\n');

    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportLogs = () => {
    const exportData = logs.map(log => ({
        'رقم الجلسة': log.id,
        'التاريخ': new Date(log.timestamp).toLocaleDateString('ar-EG'),
        'الوقت': new Date(log.timestamp).toLocaleTimeString('ar-EG'),
        'اسم العميل': log.clientName || 'غير معروف',
        'المدة (ثانية)': log.duration.toFixed(0),
        'ملخص الطلب': log.botResponse,
        'سجل المحادثة الكامل': log.userQuery
    }));
    downloadCSV(exportData, `mosaad_logs_${new Date().toISOString().slice(0,10)}.csv`);
  };

  const handlePrintLogs = () => {
    if (logs.length === 0) {
        alert('لا توجد سجلات للطباعة');
        return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const content = `
      <html dir="rtl" lang="ar">
        <head>
          <title>سجل المحادثات - Modern Soft</title>
          <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Cairo', sans-serif; padding: 20px; background: #fff; }
            .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #eee; padding-bottom: 20px; }
            .header h1 { color: #2563eb; margin: 0; }
            .header p { color: #666; margin: 5px 0 0; }
            .session-card { 
                border: 1px solid #e5e7eb; 
                border-radius: 8px; 
                margin-bottom: 20px; 
                padding: 15px; 
                page-break-inside: avoid;
                background: #f9fafb;
            }
            .meta { 
                display: flex; 
                justify-content: space-between; 
                border-bottom: 1px solid #e5e7eb; 
                padding-bottom: 10px; 
                margin-bottom: 10px;
                font-size: 12px;
                color: #4b5563;
            }
            .client-name { font-weight: bold; color: #1f2937; font-size: 14px; }
            .transcript { font-size: 13px; line-height: 1.6; white-space: pre-wrap; color: #374151; }
            .summary-badge {
                display: inline-block;
                background: #e0e7ff;
                color: #3730a3;
                padding: 2px 8px;
                border-radius: 4px;
                font-size: 11px;
                margin-top: 5px;
            }
            @media print {
                body { padding: 0; }
                .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>سجل محادثات المساعد الذكي</h1>
            <p>Modern Soft - e-stock Support Agent</p>
            <p style="font-size: 12px; color: #999">تم االستخراج بتاريخ: ${new Date().toLocaleString('ar-EG')}</p>
          </div>
          
          <div class="logs-container">
            ${logs.map(log => `
                <div class="session-card">
                    <div class="meta">
                        <div>
                            <span class="client-name">👤 ${log.clientName || 'زائر'}</span>
                            <br/>
                            <span class="summary-badge">${log.botResponse}</span>
                        </div>
                        <div style="text-align: left;">
                            <div>📅 ${new Date(log.timestamp).toLocaleDateString('ar-EG')}</div>
                            <div>🕒 ${new Date(log.timestamp).toLocaleTimeString('ar-EG')}</div>
                        </div>
                    </div>
                    <div class="transcript">${log.userQuery}</div>
                </div>
            `).join('')}
          </div>
          
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(content);
    printWindow.document.close();
  };

  const handleExportFeedback = () => {
    const exportData = feedback.map(fb => ({
         'التاريخ': new Date(fb.timestamp).toLocaleDateString('ar-EG'),
         'الوقت': new Date(fb.timestamp).toLocaleTimeString('ar-EG'),
         'التقييم': fb.rating,
         'التعليق': fb.comment || '',
         'رقم الجلسة': fb.chatId
    }));
    downloadCSV(exportData, `mosaad_feedback_${new Date().toISOString().slice(0,10)}.csv`);
  };

  // --- Analytics Logic ---
  const totalUsers = logs.length;
  const averageRating = feedback.length 
    ? (feedback.reduce((acc, curr) => acc + curr.rating, 0) / feedback.length).toFixed(1) 
    : '0';

  // Group logs by date for trend chart
  const logsByDate = logs.reduce((acc: any, log) => {
      const date = new Date(log.timestamp).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });
      acc[date] = (acc[date] || 0) + 1;
      return acc;
  }, {});

  const trendData = Object.keys(logsByDate).map(date => ({
      name: date,
      sessions: logsByDate[date]
  })).reverse().slice(0, 7); 

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[500px] transition-colors">
        <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-xl w-full max-w-md border border-gray-100 dark:border-gray-700 transition-all duration-300">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl shadow-sm">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                {isResetMode ? (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
                ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                )}
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-800 dark:text-white">
                {isResetMode ? 'استعادة كلمة المرور' : 'لوحة تحكم المسؤول'}
            </h2>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-2">
                {isResetMode 
                    ? 'أدخل مفتاح الاستعادة لتعيين كلمة مرور جديدة' 
                    : 'يرجى إدخال كلمة المرور للمتابعة'}
            </p>
          </div>
          
          {!isResetMode ? (
              <form onSubmit={handleLogin} className="space-y-4 animate-in fade-in slide-in-from-right-4">
                <input
                    type="password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="كلمة المرور"
                    className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-center text-lg bg-gray-50 dark:bg-gray-700 focus:bg-white dark:focus:bg-gray-600 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                    autoFocus
                />
                {errorMsg && (
                  <p className="text-red-500 text-sm text-center font-medium bg-red-50 dark:bg-red-900/30 py-2 rounded">
                    {errorMsg}
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                >
                  دخول
                </button>
                <div className="text-center pt-2">
                    <button 
                        type="button"
                        onClick={() => { setIsResetMode(true); setErrorMsg(''); setResetStatus('idle'); }}
                        className="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 underline transition-colors"
                    >
                        نسيت كلمة المرور؟
                    </button>
                </div>
              </form>
          ) : (
              <form onSubmit={handleResetPassword} className="space-y-4 animate-in fade-in slide-in-from-left-4">
                  <div>
                      <input
                        type="text"
                        value={resetKey}
                        onChange={(e) => setResetKey(e.target.value)}
                        placeholder="مفتاح الاستعادة (admin-recovery)"
                        className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-center text-lg bg-gray-50 dark:bg-gray-700 focus:bg-white dark:focus:bg-gray-600 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 mb-3"
                        autoFocus
                      />
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="كلمة المرور الجديدة"
                        className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-center text-lg bg-gray-50 dark:bg-gray-700 focus:bg-white dark:focus:bg-gray-600 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                      />
                  </div>
                  
                  {errorMsg && (
                    <p className={`text-sm text-center font-medium py-2 rounded ${resetStatus === 'success' ? 'text-green-600 bg-green-50 dark:bg-green-900/30 dark:text-green-400' : 'text-red-500 bg-red-50 dark:bg-red-900/30'}`}>
                      {errorMsg}
                    </p>
                  )}
                  
                  {resetStatus !== 'success' && (
                      <button
                        type="submit"
                        className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-xl transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                      >
                        تغيير كلمة المرور
                      </button>
                  )}
                  
                  <div className="text-center pt-2">
                      <button 
                          type="button"
                          onClick={() => { setIsResetMode(false); setErrorMsg(''); setResetStatus('idle'); }}
                          className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 font-medium transition-colors flex items-center justify-center gap-1 mx-auto"
                      >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" transform="scale(-1,1) translate(-24,0)" />
                          </svg>
                          عودة لتسجيل الدخول
                      </button>
                  </div>
              </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-gray-50/50 dark:bg-gray-900/50 sm:rounded-2xl rounded-none overflow-hidden shadow-2xl border-0 sm:border border-gray-100 dark:border-gray-700 font-sans transition-colors" dir="rtl">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row justify-between items-center p-4 sm:p-6 bg-white dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700">
        <div className="flex items-center gap-3">
            <div className="bg-blue-50 dark:bg-blue-900/30 p-2 rounded-lg text-blue-600 dark:text-blue-400">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6a7.5 7.5 0 107.5 7.5h-7.5V6z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5H21A7.5 7.5 0 0013.5 3v7.5z" />
                </svg>
            </div>
            <h1 className="text-xl font-bold text-gray-800 dark:text-white tracking-tight">لوحة التحكم</h1>
        </div>
        
        <div className="flex items-center gap-4 mt-4 md:mt-0 w-full md:w-auto">
            <div className="flex bg-gray-100/80 dark:bg-gray-700/50 p-1 rounded-xl w-full md:w-auto overflow-x-auto">
            <button 
                onClick={() => setActiveTab('analytics')}
                className={`flex-1 md:flex-none px-5 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${activeTab === 'analytics' ? 'bg-white dark:bg-gray-600 text-blue-600 dark:text-blue-300 shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
            >
                الإحصائيات
            </button>
            <button 
                onClick={() => setActiveTab('history')}
                className={`flex-1 md:flex-none px-5 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${activeTab === 'history' ? 'bg-white dark:bg-gray-600 text-blue-600 dark:text-blue-300 shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
            >
                سجل المحادثات
            </button>
            <button 
                onClick={() => setActiveTab('upload')}
                className={`flex-1 md:flex-none px-5 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${activeTab === 'upload' ? 'bg-white dark:bg-gray-600 text-blue-600 dark:text-blue-300 shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
            >
                إدارة المعرفة
            </button>
            </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 p-4 sm:p-6 scrollbar-thin scrollbar-thumb-gray-200 dark:scrollbar-thumb-gray-600">
        
        {/* --- Analytics Section --- */}
        {activeTab === 'analytics' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col justify-between h-32 relative group">
                <div className="flex justify-between items-start">
                    <h3 className="text-gray-400 dark:text-gray-500 font-medium text-xs uppercase tracking-wider">تقييم المحادثات</h3>
                    <button 
                        onClick={handleExportFeedback}
                        className="text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors" 
                        title="تصدير بيانات التقييم (CSV)"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                        </svg>
                    </button>
                </div>
                <div className="flex items-end justify-between">
                    <p className="text-3xl font-bold text-gray-800 dark:text-white">{averageRating}<span className="text-lg text-gray-400 font-normal">/5.0</span></p>
                    <span className="text-green-500 dark:text-green-400 text-xs font-bold bg-green-50 dark:bg-green-900/30 px-2 py-1 rounded-full">+4.2%</span>
                </div>
              </div>
              <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col justify-between h-32">
                <h3 className="text-gray-400 dark:text-gray-500 font-medium text-xs uppercase tracking-wider">إجمالي الجلسات</h3>
                <div className="flex items-end justify-between">
                    <p className="text-3xl font-bold text-gray-800 dark:text-white">{totalUsers}</p>
                    <span className="text-blue-500 dark:text-blue-400 text-xs font-bold bg-blue-50 dark:bg-blue-900/30 px-2 py-1 rounded-full">جلسة</span>
                </div>
              </div>
              <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col justify-between h-32">
                <h3 className="text-gray-400 dark:text-gray-500 font-medium text-xs uppercase tracking-wider">حجم المعرفة</h3>
                <div className="flex items-end justify-between">
                    <p className="text-3xl font-bold text-gray-800 dark:text-white">
                        {(docsCount / 1024).toFixed(1)} <span className="text-lg text-gray-400 font-normal">ك.ب</span>
                    </p>
                    <span className="text-purple-500 dark:text-purple-400 text-xs font-bold bg-purple-50 dark:bg-purple-900/30 px-2 py-1 rounded-full">نشط</span>
                </div>
              </div>
            </div>

            {/* Charts */}
            <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
                <h3 className="text-gray-800 dark:text-white font-bold mb-6 text-sm uppercase tracking-wider">مؤشر التفاعل اليومي</h3>
                <div className="h-64 w-full" dir="ltr">
                    {trendData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={trendData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDarkMode ? "#374151" : "#f3f4f6"} />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 12}} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 12}} />
                                <Tooltip 
                                    contentStyle={{ 
                                        borderRadius: '12px', 
                                        border: 'none', 
                                        boxShadow: '0 4px 20px -2px rgba(0,0,0,0.1)', 
                                        textAlign: 'right',
                                        backgroundColor: isDarkMode ? '#1f2937' : '#fff',
                                        color: isDarkMode ? '#fff' : '#000'
                                    }} 
                                    cursor={{stroke: '#e5e7eb', strokeWidth: 2}}
                                />
                                <Line 
                                    type="monotone" 
                                    dataKey="sessions" 
                                    stroke="#3b82f6" 
                                    strokeWidth={3} 
                                    dot={{r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: isDarkMode ? '#1f2937' : '#fff'}} 
                                    activeDot={{r: 6}}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="h-full flex items-center justify-center text-gray-400 text-sm">لا توجد بيانات كافية للعرض</div>
                    )}
                </div>
            </div>
          </div>
        )}

        {/* --- Knowledge Management Section --- */}
        {activeTab === 'upload' && (
          <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-300">
             
             {/* Snippet Entry Box */}
             <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
                 <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
                     <span>✍️</span> إضافة معلومة جديدة
                 </h3>
                 <div className="space-y-3">
                     <textarea 
                        value={snippetText}
                        onChange={e => setSnippetText(e.target.value)}
                        placeholder="اكتب المعلومة هنا.. (مثال: طريقة حل مشكلة 505 في السيرفر هي...)"
                        className="w-full p-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-gray-700 dark:text-gray-100 min-h-[100px] placeholder-gray-400 dark:placeholder-gray-500"
                     />
                     
                     <div className="flex items-center gap-3">
                         <label className="cursor-pointer bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 px-4 py-2 rounded-lg text-sm font-bold transition-colors flex items-center gap-2">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                            </svg>
                            إرفاق صورة
                            <input 
                                type="file" 
                                accept="image/*" 
                                className="hidden" 
                                ref={imageInputRef}
                                onChange={handleSnippetImageSelect} 
                            />
                         </label>
                         
                         {snippetImage && (
                             <div className="flex items-center gap-2 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-3 py-1 rounded-lg text-xs font-bold">
                                 <span>تم اختيار صورة</span>
                                 <button onClick={() => { setSnippetImage(null); if(imageInputRef.current) imageInputRef.current.value = ''; }} className="text-red-500 hover:text-red-700">✕</button>
                             </div>
                         )}

                         <div className="flex-1"></div>

                         <button 
                            onClick={handleAddSnippet}
                            disabled={!snippetText.trim()}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-bold shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                         >
                             إضافة
                         </button>
                     </div>
                 </div>
             </div>

             {/* Existing Snippets List */}
             {snippets.length > 0 && (
                 <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
                     <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-4">المعلومات المضافة ({snippets.length})</h3>
                     <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin">
                         {snippets.map(snippet => (
                             <div key={snippet.id} className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-xl border border-gray-200 dark:border-gray-600 flex gap-4 items-start group">
                                 {snippet.imageUrl && (
                                     <div className="w-16 h-16 bg-gray-200 dark:bg-gray-600 rounded-lg overflow-hidden flex-shrink-0 border border-gray-300 dark:border-gray-500">
                                         <img src={snippet.imageUrl} alt="snippet" className="w-full h-full object-cover" />
                                     </div>
                                 )}
                                 <div className="flex-1">
                                     <p className="text-gray-700 dark:text-gray-200 text-sm whitespace-pre-wrap">{snippet.content}</p>
                                     <span className="text-[10px] text-gray-400 mt-2 block">{new Date(snippet.timestamp).toLocaleDateString('ar-EG')}</span>
                                 </div>
                                 <button 
                                    onClick={() => handleDeleteSnippet(snippet.id)}
                                    className="text-red-400 hover:text-red-600 p-2 rounded-full hover:bg-red-50 dark:hover:bg-red-900/30 opacity-0 group-hover:opacity-100 transition-all"
                                 >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                                    </svg>
                                 </button>
                             </div>
                         ))}
                     </div>
                 </div>
             )}

             <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm text-center">
                 <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                    </svg>
                 </div>
                 <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-2">تحديث قاعدة المعرفة (PDF)</h3>
                 <p className="text-gray-500 dark:text-gray-400 text-sm mb-8 max-w-sm mx-auto leading-relaxed">
                     يمكنك رفع ملفات PDF (مثل أدلة الاستخدام أو المستندات الفنية) ليقوم البوت بقراءتها والتعلم منها تلقائياً.
                 </p>
                 
                 {/* Notifications */}
                 {uploadError && (
                     <div className="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 p-4 rounded-xl text-sm font-medium mb-4 text-center border border-red-100 dark:border-red-800 animate-in slide-in-from-top-2">
                         {uploadError}
                     </div>
                 )}
                 {uploadSuccess && (
                     <div className="bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 p-4 rounded-xl text-sm font-medium mb-4 text-center border border-green-100 dark:border-green-800 animate-in slide-in-from-top-2">
                         تم رفع الملف بنجاح! تم تحليل واستخراج البيانات.
                     </div>
                 )}

                 <div className="space-y-4">
                     <div className="text-right">
                         <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1 uppercase tracking-wide">وصف الملف</label>
                         <input 
                            type="text" 
                            value={pdfDescription}
                            onChange={(e) => setPdfDescription(e.target.value)}
                            placeholder="مثال: دليل المستخدم 2025..."
                            className="w-full p-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-gray-700 dark:text-gray-100 disabled:opacity-50"
                            disabled={pdfUploading}
                         />
                     </div>

                     <div className="flex flex-col gap-3">
                         <input 
                            type="file" 
                            accept="application/pdf"
                            ref={pdfInputRef}
                            onChange={handlePdfUpload}
                            className="hidden" 
                         />
                         
                         {pdfUploading ? (
                             <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-xl overflow-hidden p-4">
                                 <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-2">
                                     <span>{uploadProgress}</span>
                                     <span>{uploadProgressPercent}%</span>
                                 </div>
                                 <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-2">
                                     <div 
                                        className="bg-blue-600 h-2 rounded-full transition-all duration-300 ease-out"
                                        style={{ width: `${uploadProgressPercent}%` }}
                                     ></div>
                                 </div>
                             </div>
                         ) : (
                             <button 
                                onClick={() => pdfInputRef.current?.click()}
                                disabled={pdfUploading}
                                className="w-full py-3 rounded-xl font-bold text-white transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700"
                             >
                                اختر ملف PDF
                             </button>
                         )}
                     </div>
                 </div>
                 
                 {docsCount > 0 && (
                     <div className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-700 flex justify-between items-center">
                         <div className="text-right">
                             <p className="text-sm font-bold text-gray-800 dark:text-white">حالة الذاكرة الحالية</p>
                             <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse"></span>
                                <p className="text-xs font-medium text-purple-600 dark:text-purple-400">
                                     {docsCount.toLocaleString()} حرف
                                </p>
                             </div>
                         </div>
                         <button 
                            onClick={handleClearDocs} 
                            disabled={pdfUploading}
                            className="text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg transition-colors text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 bg-red-50 dark:bg-red-900/30 hover:bg-red-100 dark:hover:bg-red-900/50"
                         >
                             حذف الذاكرة
                         </button>
                     </div>
                 )}
             </div>
          </div>
        )}

        {/* --- History Viewer Section --- */}
        {activeTab === 'history' && (
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden animate-in fade-in duration-300">
            <div className="p-4 border-b border-gray-50 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-700/30 flex justify-between items-center">
                <h3 className="font-bold text-gray-700 dark:text-gray-200 text-sm">أحدث الجلسات</h3>
                <div className="flex items-center gap-2">
                    <button 
                        onClick={handlePrintLogs}
                        className="text-xs flex items-center gap-1 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 hover:bg-red-100 dark:hover:bg-red-900/50 px-3 py-1.5 rounded-lg transition-colors font-semibold border border-red-100 dark:border-red-800"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0110.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0l.229 2.523a1.125 1.125 0 01-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0021 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 00-1.913-.247M6.34 18H5.25A2.25 2.25 0 013 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 011.913-.247m10.5 0a48.536 48.536 0 00-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5zm-3 0h.008v.008H15V10.5z" />
                        </svg>
                        طباعة / PDF
                    </button>
                    <button 
                        onClick={handleExportLogs}
                        className="text-xs flex items-center gap-1 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 px-3 py-1.5 rounded-lg transition-colors font-semibold"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                        </svg>
                        تصدير (CSV)
                    </button>
                    <span className="text-xs text-gray-400 bg-white dark:bg-gray-700 px-2 py-1 rounded-md border border-gray-200 dark:border-gray-600">{logs.length} المجموع</span>
                </div>
            </div>
            <div className="divide-y divide-gray-50 dark:divide-gray-700">
              {logs.length > 0 ? logs.map(log => (
                <div key={log.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition group cursor-pointer">
                  <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-md">
                              {new Date(log.timestamp).toLocaleDateString('ar-EG')}
                          </span>
                          <span className="text-xs font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-md flex items-center gap-1">
                              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3 text-gray-400">
                                <path d="M10 8a3 3 0 100-6 3 3 0 000 6zM3.465 14.493a1.23 1.23 0 00.41 1.412A9.957 9.957 0 0010 18c2.31 0 4.438-.784 6.131-2.1.43-.333.604-.903.408-1.41a7.002 7.002 0 00-13.074.003z" />
                              </svg>
                              {log.clientName || 'زائر'}
                          </span>
                      </div>
                      <span className="text-xs text-gray-400 font-mono" dir="ltr">{log.duration.toFixed(0)}s</span>
                  </div>
                  <div className="mb-1">
                      <p className="text-xs font-bold text-gray-800 dark:text-gray-200">الملخص:</p>
                      <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-1">{log.botResponse}</p>
                  </div>
                  <details className="group/details">
                      <summary className="text-xs text-blue-500 cursor-pointer hover:underline list-none select-none">عرض التفاصيل...</summary>
                      <p className="text-xs text-gray-600 dark:text-gray-400 mt-2 bg-gray-50 dark:bg-gray-700/50 p-2 rounded leading-relaxed whitespace-pre-wrap font-mono">
                          {log.userQuery}
                      </p>
                  </details>
                </div>
              )) : (
                  <div className="p-12 text-center text-gray-400">لا توجد سجلات محادثات حتى الآن.</div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default AdminDashboard;
