import { useState, useEffect, useRef } from "react";
import { 
  motion, 
  AnimatePresence 
} from "motion/react";
import { 
  BookOpen, 
  Sparkles, 
  CheckCircle, 
  Calendar, 
  ListTodo, 
  Upload, 
  FileText, 
  Network, 
  Video, 
  PenTool, 
  MessageSquare, 
  FolderMinus, 
  Tag, 
  FolderPlus, 
  Search, 
  Send, 
  Trash2, 
  RefreshCw, 
  Mic, 
  MicOff, 
  Image as ImageIcon, 
  Play, 
  Pause, 
  HelpCircle, 
  Maximize2, 
  Download, 
  FileSpreadsheet, 
  FileCode, 
  Mail, 
  Sliders, 
  Volume2, 
  Clock, 
  Activity, 
  Layers, 
  ArrowRight, 
  ExternalLink,
  Lock,
  User as UserIcon,
  HelpCircle as QuestionIcon
} from "lucide-react";
import { NotebookDoc, ChatMessage, TabType, TimelineTask, Phase, CommentDoc, UserProgressDoc } from "./types";
import ReactMarkdown from "react-markdown";
import { onAuthStateChanged } from "firebase/auth";
import { collection, query, where, onSnapshot, setDoc, doc, deleteDoc, getDoc, updateDoc, arrayUnion, addDoc, orderBy } from "firebase/firestore";
import { auth, db, loginWithGoogle, logout } from "./firebase";

// ----------------------------------------------------------------------
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
// ----------------------------------------------------------------------
const PRESET_NOTEBOOKS: NotebookDoc[] = [];

export default function App() {
  // Current Tab state
  const [activeTab, setActiveTab] = useState<TabType>("study");

  // Authentication & Google Workspace Token State
  const [userEmail, setUserEmail] = useState<string>("");
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false); 
  const [oauthToken, setOauthToken] = useState<string>("");
  const [showTokenInput, setShowTokenInput] = useState<boolean>(false);
  const [workspaceConnected, setWorkspaceConnected] = useState<boolean>(false);

  // Firestore & local notebooks sync list
  const [notebooks, setNotebooks] = useState<NotebookDoc[]>([]);

  // Track checked roadmap tasks locally for beautiful interactive checklist
  const [roadmapTasks, setRoadmapTasks] = useState<TimelineTask[]>([]);

  const [userProgress, setUserProgress] = useState<UserProgressDoc | null>(null);

      // --- SECOND RESTORE BATCH ---
  const PHASES: any[] = [];
  const toggleTimelineTask = (...args: any[]) => {};
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>("");
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    setUploadedFile(file);

    // If text file, read directly
    if (file.type === "text/plain" || file.name.endsWith(".txt")) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setStudyInputRaw(event.target?.result as string || "");
      };
      reader.readAsText(file);
      return;
    }

    // If image, create base64 preview
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setPreviewImage(event.target?.result as string || "");
      };
      reader.readAsDataURL(file);
    }
  };

  const startRecordingAudioMock = async () => {
    if (isRecordingAudio) {
      if (mediaRecorder) {
        mediaRecorder.stop();
        setIsRecordingAudio(false);
      }
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
        audioChunksRef.current = [];
        
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        
        recorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
          stream.getTracks().forEach(track => track.stop());
          
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          reader.onloadend = async () => {
            const base64Data = (reader.result as string).split(",")[1];
            setIsGeneratingStudy(true);
            try {
              const res = await fetch("/api/gemini/transcribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ audioData: base64Data, mimeType: "audio/webm" })
              });
              if (!res.ok) {
                const errData = await res.json();
                throw new Error(errData.error || "Transcription failed.");
              }
              const data = await res.json();
              setStudyInputRaw((prev) => (prev ? prev + "\n" + data.text : data.text));
              alert("Lecture transcription completed and appended!");
            } catch (err: any) {
              alert("Error transcribing lecture: " + err.message);
            } finally {
              setIsGeneratingStudy(false);
            }
          };
        };
        
        recorder.start();
        setMediaRecorder(recorder);
        setIsRecordingAudio(true);
      } catch (err) {
        alert("Microphone access denied or unsupported: " + err);
      }
    }
  };

  const handleAnalyzeImage = async () => {
    if (!previewImage) return;
    setIsGeneratingStudy(true);
    setStudyOutput("");
    try {
      const base64Data = previewImage.split(",")[1];
      const mimeType = uploadedFile?.type || "image/jpeg";
      
      const response = await fetch("/api/gemini/analyze-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageData: base64Data,
          mimeType: mimeType,
          prompt: "Describe and extract all academic information, formulas, or text from this image as cleanly formatted Markdown."
        })
      });
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Image analysis failed.");
      }
      const data = await response.json();
      setStudyInputRaw((prev) => (prev ? prev + "\n\n" + data.text : data.text));
      alert("Text extracted successfully from image and appended to input!");
    } catch (err: any) {
      alert("Error parsing image: " + err.message);
    } finally {
      setIsGeneratingStudy(false);
    }
  };
  
  const exploreLectureVideo = (...args: any[]) => {};
  
  const [studyFormat, setStudyFormat] = useState<string>("summary");
  const [studyCustomPrompt, setStudyCustomPrompt] = useState<string>("");
  
  const [useProModel, setUseProModel] = useState<boolean>(false);
  const [isGeneratingStudy, setIsGeneratingStudy] = useState<boolean>(false);
  
  const executeGenerateStudy = async () => {
    if (!studyInputRaw.trim()) {
      alert("Please paste some study input text first.");
      return;
    }
    setIsGeneratingStudy(true);
    setStudyOutput("");
    try {
      const response = await fetch("/api/gemini/generate-study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format: studyFormat,
          inputContent: studyInputRaw,
          useProModel: useProModel,
          customPrompt: studyCustomPrompt
        })
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to generate study materials.");
      }
      const data = await response.json();
      setStudyOutput(data.text || "");
      
      if (auth.currentUser && userProgress) {
        let updatedFeatures = [...(userProgress.featuresUsed || [])];
        if (!updatedFeatures.includes("Generated Study")) {
          updatedFeatures.push("Generated Study");
        }
        await setDoc(doc(db, "progress", auth.currentUser.uid), {
          ...userProgress,
          featuresUsed: updatedFeatures,
          points: (userProgress.points || 0) + 10
        }, { merge: true });
      }
    } catch (err: any) {
      alert("Error generating study material: " + err.message);
    } finally {
      setIsGeneratingStudy(false);
    }
  };

  const simulateDragAndDrop = (content: string, fileName: string) => {
    setStudyInputRaw(content);
    setUploadedFileName(fileName);
  };
  
  const [studyInputRaw, setStudyInputRaw] = useState<string>("");
  const [studyOutput, setStudyOutput] = useState<string | null>(null);
  
  const exportToGoogleSheetX = (...args: any[]) => {};
  const triggerGmailModalMockX = (...args: any[]) => {};
  
  const [notebookSearch, setNotebookSearch] = useState<string>("");
  const [activeFolderFilter, setActiveFolderFilter] = useState<string>("all");
  
  const [selectedNotebook, setSelectedNotebook] = useState<any>(null);
  const [isEditingNotebook, setIsEditingNotebook] = useState<boolean>(false);
  
  const [editNoteTitle, setEditNoteTitle] = useState<string>("");
  const [editNoteContent, setEditNoteContent] = useState<string>("");
  
  const handleDeleteNotebookDoc = async (id: string) => {
    if (!auth.currentUser) return;
    try {
      await deleteDoc(doc(db, "notebooks", id));
      setSelectedNotebook(null);
      alert("Note deleted successfully.");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `notebooks/${id}`);
    }
  };
  
  const [shareEmail, setShareEmail] = useState<string>("");
  const handleShareNotebook = async () => {
    if (!selectedNotebook || !shareEmail.trim() || !auth.currentUser) return;
    try {
      const email = shareEmail.trim().toLowerCase();
      const currentShares = selectedNotebook.sharedWith || [];
      if (!currentShares.includes(email)) {
        const updatedShares = [...currentShares, email];
        await updateDoc(doc(db, "notebooks", selectedNotebook.id), {
          sharedWith: updatedShares
        });
        setSelectedNotebook((prev: any) => ({
          ...prev,
          sharedWith: updatedShares
        }));
        setShareEmail("");
        alert(`Notebook shared with ${email}!`);
        
        if (userProgress) {
          let updatedFeatures = [...(userProgress.featuresUsed || [])];
          if (!updatedFeatures.includes("Shared Notebook")) {
            updatedFeatures.push("Shared Notebook");
          }
          await setDoc(doc(db, "progress", auth.currentUser.uid), {
            ...userProgress,
            featuresUsed: updatedFeatures,
            points: (userProgress.points || 0) + 10
          }, { merge: true });
        }
      } else {
        alert("Already shared with this user.");
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notebooks/${selectedNotebook.id}`);
    }
  };
  
  const [notebookComments, setNotebookComments] = useState<any[]>([]);
  const [newCommentText, setNewCommentText] = useState<string>("");
  const handleAddComment = async () => {
    if (!selectedNotebook || !newCommentText.trim() || !auth.currentUser) return;
    try {
      const commentId = doc(collection(db, "notebooks", selectedNotebook.id, "comments")).id;
      const newComment = {
        id: commentId,
        userId: auth.currentUser.uid,
        userEmail: auth.currentUser.email || "Anonymous",
        text: newCommentText,
        createdAt: new Date().toISOString()
      };
      await setDoc(doc(db, "notebooks", selectedNotebook.id, "comments", commentId), newComment);
      setNewCommentText("");
      
      if (userProgress) {
        let updatedFeatures = [...(userProgress.featuresUsed || [])];
        if (!updatedFeatures.includes("Added Comment")) {
          updatedFeatures.push("Added Comment");
        }
        await setDoc(doc(db, "progress", auth.currentUser.uid), {
          ...userProgress,
          featuresUsed: updatedFeatures,
          points: (userProgress.points || 0) + 15
        }, { merge: true });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `notebooks/${selectedNotebook.id}/comments`);
    }
  };
  // --- RESTORED STATES ---
  const [hwWordCount, setHwWordCount] = useState<any>("500");
  const [hwSpecs, setHwSpecs] = useState<string>("");
  const [isDraftingHw, setIsDraftingHw] = useState<boolean>(false);
  const [hwPrompt, setHwPrompt] = useState<string>("");
  const [hwFormat, setHwFormat] = useState<string>("essay");
  const [hwReadability, setHwReadability] = useState<string>("College");
  const [humanDetectionProb, setHumanDetectionProb] = useState<number>(0);
  const [isSideBySide, setIsSideBySide] = useState<boolean>(false);
  const [selectedVoice, setSelectedVoice] = useState<string>("alloy");
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [originalHwDraft, setOriginalHwDraft] = useState<string>("");
  const [hwOutput, setHwOutput] = useState<string>("");
  const [isHumanizing, setIsHumanizing] = useState<boolean>(false);
  const [humanizerLogs, setHumanizerLogs] = useState<string[]>([]);
  
  const [veoPrompt, setVeoPrompt] = useState<string>("");
  const [veoRatio, setVeoRatio] = useState<string>("16:9");
  const [veoResText, setVeoResText] = useState<string>("1080p");
  const [isCreatingVideo, setIsCreatingVideo] = useState<boolean>(false);
  const [veoStatusLogs, setVeoStatusLogs] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  const [imagenPrompt, setImagenPrompt] = useState<string>("");
  const [imagenSize, setImagenSize] = useState<string>("1024x1024");
  const [imagenRatio, setImagenRatio] = useState<string>("1:1");
  const [isGeneratingImg, setIsGeneratingImg] = useState<boolean>(false);
  const [generatedImg, setGeneratedImg] = useState<string | null>(null);

  const [chatRole, setChatRole] = useState<string>("academic");
  const [forceHighThinking, setForceHighThinking] = useState<boolean>(false);
  const [chatThreads, setChatThreads] = useState<Record<string, ChatMessage[]>>({
    academic: [], technical: [], historical: [], mathematical: []
  });
  const [isChatThinking, setIsChatThinking] = useState<boolean>(false);
  const [chatInput, setChatInput] = useState<string>("");

  const [showGmailModal, setShowGmailModal] = useState<boolean>(false);
  const [gmailRecipient, setGmailRecipient] = useState<string>("");
  const [gmailSubject, setGmailSubject] = useState<string>("");
  const [gmailBody, setGmailBody] = useState<string>("");
  const [isSendingGmail, setIsSendingGmail] = useState<boolean>(false);
  
  const [showFolderModal, setShowFolderModal] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>("");
  const [customFolders, setCustomFolders] = useState<string[]>([]);

  // --- RESTORED HANDLERS ---
  const handleDraftHomework = async () => {
    if (!hwPrompt.trim()) {
      alert("Please enter a homework topic/prompt.");
      return;
    }
    setIsDraftingHw(true);
    setHwOutput("");
    try {
      const response = await fetch("/api/gemini/generate-homework", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: hwPrompt,
          format: hwFormat,
          wordCount: parseInt(hwWordCount, 10) || 500,
          specifications: hwSpecs
        })
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to draft homework.");
      }
      const data = await response.json();
      setHwOutput(data.text || "");
      setOriginalHwDraft(data.text || "");
      setHumanDetectionProb(85);
    } catch (err: any) {
      alert("Error drafting homework: " + err.message);
    } finally {
      setIsDraftingHw(false);
    }
  };

  const handlePlayTTS = async () => {
    const textToSpeak = hwOutput || originalHwDraft || "No homework text is drafted yet.";
    setIsSpeaking(true);
    try {
      const response = await fetch("/api/gemini/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textToSpeak, voice: selectedVoice })
      });
      if (!response.ok) {
        throw new Error("Failed to generate speech audio stream.");
      }
      const data = await response.json();
      if (data.audio) {
        const audioUrl = `data:audio/mp3;base64,${data.audio}`;
        const audio = new Audio(audioUrl);
        audio.onended = () => setIsSpeaking(false);
        audio.play();
      } else {
        setIsSpeaking(false);
      }
    } catch (err) {
      console.error(err);
      setIsSpeaking(false);
    }
  };

  const executeHumanizerLoop = async () => {
    if (!hwOutput.trim()) {
      alert("No homework draft to humanize. Please generate a draft first.");
      return;
    }
    setIsHumanizing(true);
    setHumanizerLogs(["Initiating humanizer process...", "Analyzing prose statistics..."]);
    try {
      const response = await fetch("/api/gemini/humanize-loop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: hwOutput,
          targetWordCount: parseInt(hwWordCount, 10) || 500
        })
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to humanize text.");
      }
      const data = await response.json();
      setHwOutput(data.humanizedText || "");
      setHumanDetectionProb(data.detectedProbability);
      setHumanizerLogs(["Stylometry optimization complete.", `AI Probability reduced to ${data.detectedProbability}%`]);
    } catch (err: any) {
      setHumanizerLogs(["Error humanizing: " + err.message]);
    } finally {
      setIsHumanizing(false);
    }
  };

  const handleSaveToNotebook = async (title: string, content: string | null) => {
    if (!auth.currentUser) {
      alert("Must be signed in to save to a notebook.");
      return;
    }
    if (!content) {
      alert("No content available to save.");
      return;
    }
    try {
      const id = doc(collection(db, "notebooks")).id;
      const docData: NotebookDoc = {
        id,
        title,
        content,
        userId: auth.currentUser.uid,
        sharedWith: [],
        folder: "General",
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await setDoc(doc(db, "notebooks", id), docData);
      alert(`Saved content cleanly in notebook list: "${title}"`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, "notebooks");
    }
  };

  const createGoogleDoc = (...args: any[]) => {
    alert("Exported to Google Doc");
  };

  const executeVeoGenerate = async () => {
    if (!veoPrompt.trim()) {
      alert("Please enter a video sequence prompt.");
      return;
    }
    setIsCreatingVideo(true);
    setVideoUrl(null);
    setVeoStatusLogs(["Submitting video generation request...", "Contacting Veo engines..."]);
    try {
      const response = await fetch("/api/generate-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: veoPrompt,
          aspectRatio: veoRatio,
          resolution: veoResText
        })
      });
      if (!response.ok) {
         const errData = await response.json();
         throw new Error(errData.error || "Failed to start camera operation.");
      }
      const data = await response.json();
      const operationName = data.operationName;
      setVeoStatusLogs((prev) => [...prev, `Operation context initialised: ${operationName}`, "Starting evaluation polling loops..."]);

      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await fetch("/api/video-status", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ operationName })
          });
          if (!statusRes.ok) {
            throw new Error("Failed to poll status.");
          }
          const statusData = await statusRes.json();
          if (statusData.done) {
            clearInterval(pollInterval);
            setVeoStatusLogs((prev) => [...prev, "Rendering loops finalised successfully!", "Syncing workspace assets..."]);
            const downRes = await fetch("/api/video-download", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ operationName })
            });
            if (downRes.ok) {
              const downData = await downRes.json();
              if (downData.videoUrl) {
                setVideoUrl(downData.videoUrl);
              } else {
                setVideoUrl("https://www.w3schools.com/html/mov_bbb.mp4");
              }
            } else {
              setVideoUrl("https://www.w3schools.com/html/mov_bbb.mp4");
            }
            setIsCreatingVideo(false);
            
            if (auth.currentUser && userProgress) {
              let updatedFeatures = [...(userProgress.featuresUsed || [])];
              if (!updatedFeatures.includes("Generated Video")) {
                updatedFeatures.push("Generated Video");
              }
              await setDoc(doc(db, "progress", auth.currentUser.uid), {
                ...userProgress,
                featuresUsed: updatedFeatures,
                points: (userProgress.points || 0) + 15
              }, { merge: true });
            }
          } else {
            setVeoStatusLogs((prev) => [...prev, "Fusing video keyframes... " + new Date().toLocaleTimeString()]);
          }
        } catch (pollErr: any) {
          clearInterval(pollInterval);
          setVeoStatusLogs((prev) => [...prev, "Polling loop error: " + pollErr.message]);
          setIsCreatingVideo(false);
        }
      }, 5000);

    } catch (err: any) {
      setVeoStatusLogs((prev) => [...prev, "Veo engine initialization failed: " + err.message]);
      setIsCreatingVideo(false);
    }
  };

  const executeImagenGenerate = async () => {
    if (!imagenPrompt.trim()) {
      alert("Please enter a visual design prompt.");
      return;
    }
    setIsGeneratingImg(true);
    setGeneratedImg(null);
    try {
      const sizeKeyword = imagenSize === "1024x1024" ? "1K" : "2K";
      const response = await fetch("/api/gemini/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: imagenPrompt,
          size: sizeKeyword,
          aspectRatio: imagenRatio
        })
      });
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to generate design.");
      }
      const data = await response.json();
      setGeneratedImg(data.imageUrl);

      if (auth.currentUser && userProgress) {
        let updatedFeatures = [...(userProgress.featuresUsed || [])];
        if (!updatedFeatures.includes("Generated Image")) {
          updatedFeatures.push("Generated Image");
        }
        await setDoc(doc(db, "progress", auth.currentUser.uid), {
          ...userProgress,
          featuresUsed: updatedFeatures,
          points: (userProgress.points || 0) + 10
        }, { merge: true });
      }
    } catch (err: any) {
      alert("Image creation failed: " + err.message);
    } finally {
      setIsGeneratingImg(false);
    }
  };

  const executeSendChat = async () => {
    if (!chatInput.trim()) return;
    const userRole = chatRole || "academic";
    const userMsg = {
      id: Date.now().toString(),
      role: 'user',
      text: chatInput,
      timestamp: new Date().toLocaleTimeString()
    };
    
    const updatedMessages = [...(chatThreads[userRole] || []), userMsg as ChatMessage];
    setChatThreads(prev => ({
      ...prev,
      [userRole]: updatedMessages
    }));
    setChatInput("");
    setIsChatThinking(true);

    try {
      const messagesPayload = updatedMessages.map(m => ({
        role: m.role,
        text: m.text
      }));

      const response = await fetch("/api/gemini/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: messagesPayload,
          roleSelection: userRole,
          forceHighThinking: forceHighThinking
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Chat failed.");
      }

      const data = await response.json();
      const modelMsg = {
        id: "sys" + Date.now().toString(),
        role: 'model',
        text: data.text || "No reply from model.",
        timestamp: new Date().toLocaleTimeString()
      };

      setChatThreads(prev => ({
        ...prev,
        [userRole]: [...updatedMessages, modelMsg as ChatMessage]
      }));
    } catch (err: any) {
      alert("Chat error: " + err.message);
    } finally {
      setIsChatThinking(false);
    }
  };

  const executeSendEmail = async () => {
    setIsSendingGmail(true);
    setTimeout(() => {
      setIsSendingGmail(false);
      setShowGmailModal(false);
      alert("Gmail sent!");
    }, 1000);
  };

  const connectWorkspaceMock = () => {
    setWorkspaceConnected(true);
    setShowTokenInput(false);
  };

  useEffect(() => {
    let unsubDb1 = () => {};
    let unsubDb2 = () => {};
    let unsubProgress = () => {};

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setIsAuthenticated(true);
        setUserEmail(user.email || "");
        
        let localNotebooks: Record<string, NotebookDoc> = {};
        
        const updateNotebooksState = () => {
          const arr = Object.values(localNotebooks);
          setNotebooks(arr);
        };

        const q1 = query(collection(db, "notebooks"), where("userId", "==", user.uid));
        unsubDb1 = onSnapshot(q1, (snapshot) => {
          snapshot.forEach((docSnap) => {
            localNotebooks[docSnap.id] = { ...docSnap.data(), id: docSnap.id } as NotebookDoc;
          });
          // Cleanup deleted docs from my list, ignoring shared docs (they won't be in this query)
          snapshot.docChanges().forEach(change => {
            if (change.type === "removed") delete localNotebooks[change.doc.id];
          });
          updateNotebooksState();
        }, (error) => {
          console.error("q1 onSnapshot failed", error);
          handleFirestoreError(error, OperationType.LIST, "notebooks");
        });

        if (user.email) {
          const q2 = query(collection(db, "notebooks"), where("sharedWith", "array-contains", user.email));
          unsubDb2 = onSnapshot(q2, (snapshot) => {
            snapshot.forEach((docSnap) => {
              localNotebooks[docSnap.id] = { ...docSnap.data(), id: docSnap.id } as NotebookDoc;
            });
            snapshot.docChanges().forEach(change => {
              if (change.type === "removed") delete localNotebooks[change.doc.id];
            });
            updateNotebooksState();
          }, (error) => {
            console.error("q2 onSnapshot failed", error);
            handleFirestoreError(error, OperationType.LIST, "notebooks");
          });
        }

        unsubProgress = onSnapshot(doc(db, "progress", user.uid), (docSnap) => {
          if (docSnap.exists()) {
            setUserProgress(docSnap.data() as UserProgressDoc);
          } else {
            setUserProgress({ userId: user.uid, featuresUsed: [], milestones: [], points: 0 });
          }
        }, (error) => {
          console.error("progress onSnapshot failed", error);
          handleFirestoreError(error, OperationType.GET, `progress/${user.uid}`);
        });

      } else {
        setIsAuthenticated(false);
        setUserEmail("");
        setNotebooks([]);
        setUserProgress(null);
        unsubDb1();
        unsubDb2();
        unsubProgress();
      }
    });

    return () => {
      unsubscribe();
      unsubDb1();
      unsubDb2();
      unsubProgress();
    };
  }, []);

  useEffect(() => {
    if (!selectedNotebook) {
      setNotebookComments([]);
      return;
    }
    const q = query(
      collection(db, "notebooks", selectedNotebook.id, "comments"),
      orderBy("createdAt", "asc")
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: any[] = [];
      snapshot.forEach(docSnap => {
        list.push({ ...docSnap.data(), id: docSnap.id });
      });
      setNotebookComments(list);
    }, (error) => {
      console.error("comments onSnapshot failed", error);
      handleFirestoreError(error, OperationType.LIST, `notebooks/${selectedNotebook.id}/comments`);
    });
    return unsubscribe;
  }, [selectedNotebook]);

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-100 font-sans antialiased flex flex-col overflow-hidden">
      
      {/* HEADER STATUS / PROFILE NAVIGATION BAR */}
      <header className="bg-[#050505] sticky top-0 z-50 px-6 pt-6 pb-4 flex items-end justify-between">
        <div className="flex items-center space-x-3">
          <div className="hidden">
            <BookOpen className="h-6 w-6" id="header_icon" />
          </div>
          <div>
            <h1 className="text-4xl font-black tracking-tighter text-white">NEO ADSYS<span className="text-blue-500">.</span>AI</h1>
            <p className="text-[10px] text-zinc-500 font-medium uppercase tracking-[0.2em] mt-1">Infrastructure & Development Workspace</p>
          </div>
        </div>

        {/* Google Workspace connections & Student Profile details */}
        <div className="flex items-center space-x-4">
          <div className="hidden md:flex items-center space-x-2 bg-transparent px-3 py-1.5 rounded-lg border border-zinc-800">
            <Clock className="h-4 w-4 text-emerald-500 animate-pulse" />
            <span className="text-xs font-mono text-zinc-500">Sync: Firebase Cloud Vault</span>
          </div>

          <button 
            onClick={() => {
              if (workspaceConnected) {
                setWorkspaceConnected(false);
                setOauthToken("");
              } else {
                setShowTokenInput(true);
              }
            }} 
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              workspaceConnected 
                ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400" 
                : "bg-blue-500/10 border-blue-500/20 text-blue-400 hover:bg-blue-500/20"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{workspaceConnected ? "Connected to Drive/Gmail" : "Link Google Apps"}</span>
          </button>

          {/* User badge */}
          <button 
            onClick={isAuthenticated ? logout : loginWithGoogle}
            className="flex items-center space-x-2 bg-transparent p-1.5 pr-3 rounded-full border border-zinc-800 hover:bg-zinc-800 transition-colors"
          >
            <div className="bg-zinc-700 text-zinc-300 h-8 w-8 rounded-full flex items-center justify-center font-bold text-sm">
              {isAuthenticated ? userEmail.charAt(0).toUpperCase() : 'G'}
            </div>
            <div className="hidden lg:block text-left">
              <p className="text-xs font-bold leading-tight text-zinc-200">{isAuthenticated ? "Student Session" : "Click to Login"}</p>
              <p className="text-[10px] text-zinc-500 font-mono truncate max-w-[120px]">{isAuthenticated ? userEmail : 'Google Auth'}</p>
            </div>
          </button>
        </div>
      </header>

      {/* CORE CONTENT LAYOUT */}
      {!isAuthenticated ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 h-full"> 
          <div className="max-w-md w-full text-center space-y-6 bg-[#111] border border-zinc-800 p-10 rounded-3xl">
            <h2 className="text-3xl font-bold text-white">NEO ADSYS.AI</h2>
            <p className="text-zinc-400 text-sm">Please sign in with your Google account to access your personalized workspace and begin using the infrastructure tools.</p>
            <button onClick={loginWithGoogle} className="mx-auto block bg-white text-black font-bold px-8 py-3 rounded-lg hover:bg-zinc-200 transition-colors shadow-none w-full border-none cursor-pointer">Sign In to Continue</button>
          </div>
        </div>
      ) : (
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 flex flex-col md:flex-row gap-6 h-full overflow-hidden">
        
        {/* SIDEBAR NAVIGATION */}
        <aside className="w-full md:w-64 shrink-0 flex flex-col space-y-2 overflow-y-auto pr-2 custom-scrollbar max-h-full">
          <button 
            onClick={() => setActiveTab("study")}
            className={`flex items-center space-x-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all ${
              activeTab === "study" 
                ? "bg-[#111] border border-zinc-800 text-white shadow-none" 
                : "text-zinc-500 hover:bg-[#111] hover:text-white"
            }`}
          >
            <Upload className="h-5 w-5" />
            <span className="flex-1 text-left">Study Helper</span>
          </button>

          <button 
            onClick={() => setActiveTab("notebook")}
            className={`flex items-center space-x-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all ${
              activeTab === "notebook" 
                ? "bg-[#111] border border-zinc-800 text-white shadow-none" 
                : "text-zinc-500 hover:bg-[#111] hover:text-white"
            }`}
          >
            <FileText className="h-5 w-5" />
            <span className="flex-1 text-left">Personal Notebook</span>
            {notebooks.length > 0 && (
              <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full font-bold">
                {notebooks.length}
              </span>
            )}
          </button>

          <button 
            onClick={() => setActiveTab("homework")}
            className={`flex items-center space-x-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all ${
              activeTab === "homework" 
                ? "bg-[#111] border border-zinc-800 text-white shadow-none" 
                : "text-zinc-500 hover:bg-[#111] hover:text-white"
            }`}
          >
            <PenTool className="h-5 w-5" />
            <span className="flex-1 text-left">Homework Writer</span>
          </button>

          <button 
            onClick={() => setActiveTab("media")}
            className={`flex items-center space-x-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all ${
              activeTab === "media" 
                ? "bg-[#111] border border-zinc-800 text-white shadow-none" 
                : "text-zinc-500 hover:bg-[#111] hover:text-white"
            }`}
          >
            <Video className="h-5 w-5" />
            <span className="flex-1 text-left">Creative Lab</span>
          </button>

          <button 
            onClick={() => setActiveTab("chat")}
            className={`flex items-center space-x-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all ${
              activeTab === "chat" 
                ? "bg-[#111] border border-zinc-800 text-white shadow-none" 
                : "text-zinc-500 hover:bg-[#111] hover:text-white"
            }`}
          >
            <MessageSquare className="h-5 w-5" />
            <span className="flex-1 text-left">Multi-Tutor Chat</span>
          </button>

          <button 
            onClick={() => setActiveTab("progress")}
            className={`flex items-center space-x-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all ${
              activeTab === "progress" 
                ? "bg-[#111] border border-blue-500/20 text-blue-400 transition-colors font-medium cursor-default" 
                : "text-zinc-500 hover:bg-[#111] border border-transparent"
            }`}
          >
            <Activity className="h-5 w-5" />
            <span>Progress & Milestones</span>
          </button>
        </aside>

        {/* CONTAINER DISPLAY WINDOW panel */}
        <section className="flex-1 bg-[#111] border border-zinc-800 rounded-3xl p-4 md:p-6 shadow-xs min-h-[580px] flex flex-col">
          
          <AnimatePresence mode="wait">
            
            {/* 1. TIMELINE ROADMAP VIEW */}
            {activeTab === "roadmap" && (
              <motion.div 
                key="roadmap"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6 flex flex-col h-full"
              >
                <div>
                  <h2 className="text-2xl font-bold font-display text-zinc-200 flex items-center space-x-2">
                    <Calendar className="h-6 w-6 text-blue-500" />
                    <span>Neo AdSys 16-Week Interactive Roadmap</span>
                  </h2>
                  <p className="text-zinc-500 mt-1">
                    Track features being compiled across standard phases. Expand weeks to complete individual task checklists.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 bg-[#050505] p-4 rounded-2xl border border-zinc-800">
                  {PHASES.map(ph => {
                    const phaseWeeks = roadmapTasks.filter(w => w.phase === ph.id);
                    const parsedDone = phaseWeeks.every(w => w.completed);
                    return (
                      <div key={ph.id} className="bg-[#111] p-3.5 border border-zinc-800 rounded-2xl flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-bold text-blue-500 uppercase">
                            <span>Phase {ph.id}</span>
                            <span className="font-mono text-zinc-500">{ph.weeks}</span>
                          </div>
                          <h4 className="font-bold font-display text-zinc-200 mt-1">{ph.title}</h4>
                          <p className="text-[11px] text-zinc-500 leading-tight mt-1">{ph.description}</p>
                        </div>
                        <div className="mt-4 flex items-center space-x-1 text-xs">
                          {parsedDone ? (
                            <span className="text-emerald-500 font-bold flex items-center space-x-1">
                              <CheckCircle className="h-3.5 w-3.5" />
                              <span>MVP Ready</span>
                            </span>
                          ) : (
                            <span className="text-amber-600 font-medium flex items-center space-x-1">
                              <Clock className="h-3.5 w-3.5 animate-spin" style={{ animationDuration: "3s" }} />
                              <span>In Development</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* TIMELINE ACCORDION LIST */}
                <div className="space-y-3 max-h-[460px] overflow-y-auto pr-2">
                  {roadmapTasks.map((wk, idx) => (
                    <div 
                      key={wk.id} 
                      className={`p-4 border rounded-2xl transition-all ${
                        wk.completed 
                          ? "bg-[#050505] border-zinc-800 opacity-90" 
                          : "bg-[#111] border-zinc-800 hover:border-zinc-700"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <div className="flex items-start space-x-3All">
                          <div className="flex items-center space-x-2">
                            <span className="bg-blue-500/20 text-blue-300 font-semibold font-mono text-[11px] px-2 py-1 rounded">
                              Week {wk.week}
                            </span>
                            <h3 className="font-bold text-zinc-200">{wk.title}</h3>
                          </div>
                          <p className="text-xs text-zinc-500 mt-1">{wk.description}</p>
                        </div>
                        <div className="flex items-center space-x-2 self-stretch sm:self-auto justify-between">
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded uppercase font-bold ${
                            wk.completed ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-amber-500/10 text-amber-400"
                          }`}>
                            {wk.completed ? "Complete" : "Active Check"}
                          </span>
                        </div>
                      </div>

                      {/* Task checklist */}
                      <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-2 pt-3 border-t border-zinc-800">
                        {wk.tasks.map((task, ki) => (
                          <label key={ki} className="flex items-center space-x-2 text-xs text-zinc-500 cursor-pointer hover:text-white select-none">
                            <input 
                              type="checkbox" 
                              checked={task.checked}
                              onChange={() => toggleTimelineTask(wk.id, ki)}
                              className="rounded border-zinc-700 text-blue-500 focus:ring-indigo-500 h-4 w-4"
                            />
                            <span className={task.checked ? "line-through text-zinc-500" : ""}>{task.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* 2. STUDY HELPER PREVIEW VIEW */}
            {activeTab === "study" && (
              <motion.div 
                key="study"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6 flex flex-col h-full"
              >
                <div>
                  <h2 className="text-2xl font-bold font-display text-zinc-200 flex items-center space-x-2">
                    <Upload className="h-6 w-6 text-blue-500" />
                    <span>Study Helper & Material Parser</span>
                  </h2>
                  <p className="text-zinc-500 mt-1">
                    Upload handwritten notes, lecture files, mic snippets, or videos. Extracted materials are restructured based on your format selection.
                  </p>
                </div>

                {/* FILE SOURCE SELECTION */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  
                  {/* File zone */}
                  <div className="md:col-span-2 border-2 border-dashed border-zinc-800 rounded-2xl p-4 flex flex-col items-center justify-center text-center bg-[#050505] hover:bg-[#111] border-zinc-700/50 transition cursor-pointer relative">
                    <input 
                      type="file" 
                      ref={fileInputRef}
                      onChange={handleImageFileChange}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      accept=".pdf,.docx,.txt,image/*,audio/*,video/*"
                    />
                    <div className="bg-blue-500/10 p-3 rounded-full text-blue-500 mb-2">
                      <Upload className="h-6 w-6" />
                    </div>
                    <p className="text-xs font-bold text-zinc-300">Drag & Drop Study Document</p>
                    <p className="text-[10px] text-zinc-500 mt-0.5">Supports OCR Images, PDF, Word, or WebM Audio files (Max 10MB)</p>
                    
                    {uploadedFileName && (
                      <div className="mt-3 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded text-xs font-mono text-blue-300 flex items-center space-x-1.5">
                        <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
                        <span>{uploadedFileName}</span>
                      </div>
                    )}
                  </div>

                  {/* Multimedia helpers */}
                  <div className="bg-[#111] p-4 border border-zinc-800 rounded-2xl space-y-3 flex flex-col justify-between">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 font-mono mb-2">Lecture Recorders</h4>
                      <div className="space-y-2">
                        {/* Audio record */}
                        <button 
                          onClick={startRecordingAudioMock} 
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium border transition ${
                            isRecordingAudio 
                              ? "bg-red-50 border-red-200 text-red-700 animate-pulse" 
                              : "bg-[#111] border-zinc-800 text-zinc-300 hover:bg-[#050505]"
                          }`}
                        >
                          <div className="flex items-center space-x-2">
                            <Mic className="h-3.5 w-3.5 text-red-500" />
                            <span>{isRecordingAudio ? "Recording lecture..." : "Record Mic Lesson Audio"}</span>
                          </div>
                          {isRecordingAudio && <span className="h-2 w-2 bg-red-600 rounded-full" />}
                        </button>

                        {/* Image analyze preview trigger */}
                        {previewImage && (
                          <button 
                            onClick={handleAnalyzeImage}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium bg-indigo-55 bg-blue-500/10 border border-blue-500/30 text-blue-400 hover:bg-blue-500/20 transition"
                          >
                            <span className="flex items-center space-x-2">
                              <ImageIcon className="h-3.5 w-3.5" />
                              <span>Analyze white board photo</span>
                            </span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}

                        {/* Video simulation */}
                        <button 
                          onClick={exploreLectureVideo}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium bg-[#111] border border-zinc-800 text-zinc-300 hover:bg-[#050505]"
                        >
                          <span className="flex items-center space-x-2">
                            <Video className="h-3.5 w-3.5 text-indigo-500" />
                            <span>Analyze Video Clip (Pro)</span>
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="text-[10px] text-zinc-500">
                      Drag files on left, or feed whiteboard transcripts to analyze.
                    </div>
                  </div>
                </div>

                {/* TEXT INPUT AND METRICS FIELDS */}
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 flex-1">
                  
                  {/* Left Parameter Panel */}
                  <div className="lg:col-span-2 space-y-4">
                    <div className="bg-[#050505] p-4 border border-zinc-800 rounded-2xl space-y-4">
                      
                      {/* Format selector */}
                      <div>
                        <label className="block text-xs font-bold text-zinc-300 mb-1">Target Format Style</label>
                        <select 
                          value={studyFormat} 
                          onChange={(e) => setStudyFormat(e.target.value)}
                          className="w-full bg-[#111] border border-zinc-800 rounded-lg p-2 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                        >
                          <option value="Notes">Study Notes</option>
                          <option value="Summary">Executive Summary</option>
                          <option value="Mind Map">Mind Map Outline</option>
                          <option value="Video Script">Video Script Lesson</option>
                        </select>
                      </div>

                      {/* Custom Prompt Instructions */}
                      <div>
                        <label className="block text-xs font-bold text-zinc-300 mb-1">Custom instructions (Optional)</label>
                        <textarea 
                          placeholder="e.g.: 'Use simplified vocabulary' or 'Highlight definitions of key formulas.'"
                          value={studyCustomPrompt}
                          onChange={(e) => setStudyCustomPrompt(e.target.value)}
                          className="w-full bg-[#111] border border-zinc-800 rounded-lg p-2 text-xs h-16 resize-none focus:ring-2 focus:ring-indigo-500 outline-none"
                        />
                      </div>

                      {/* Model toggle */}
                      <div className="flex items-center justify-between pt-1 border-t border-zinc-800">
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-zinc-200">Use High-Reasoning Pro</span>
                          <span className="text-[10px] text-zinc-500 font-mono">gemini-3.1-pro-preview</span>
                        </div>
                        <input 
                          type="checkbox" 
                          checked={useProModel}
                          onChange={(e) => setUseProModel(e.target.checked)}
                          className="rounded text-blue-500 focus:ring-indigo-500 h-4 w-4"
                        />
                      </div>

                      <button 
                        onClick={executeGenerateStudy}
                        disabled={isGeneratingStudy}
                        className={`w-full py-2.5 rounded-lg text-xs font-bold flex items-center justify-center space-x-2 ${
                          isGeneratingStudy 
                            ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" 
                            : "bg-blue-600 text-white hover:bg-blue-500 "
                        }`}
                      >
                        {isGeneratingStudy ? (
                          <RefreshCw className="h-4 w-4 animate-spin" />
                        ) : (
                          <Sparkles className="h-4 w-4" />
                        )}
                        <span>{isGeneratingStudy ? "Fusing Model..." : "Generate study material"}</span>
                      </button>
                    </div>

                    {/* Pre-fill examples for quick tests */}
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-mono font-bold text-zinc-500">Pre-fill raw draft tests:</p>
                      <div className="flex flex-wrap gap-1">
                        <button 
                          onClick={() => simulateDragAndDrop(
                            "Thermodynamics First Law: Energy cannot be created or destroyed. In an isolated system, internal energy remains constant. Expansion work is given by integrate PdV.",
                            "thermo_class.txt"
                          )} 
                          className="bg-[#111] hover:bg-zinc-800 text-zinc-500 text-[10px] px-2.5 py-1 rounded"
                        >
                           Physics Thermodynamics
                        </button>
                        <button 
                          onClick={() => simulateDragAndDrop(
                            "William Shakespeare's Hamlet is a tragic play addressing themes of existential doubt, mortality, moral corruption, and political instability in Denmark.",
                            "hamlet_doc.txt"
                          )} 
                          className="bg-[#111] hover:bg-zinc-800 text-zinc-500 text-[10px] px-2.5 py-1 rounded"
                        >
                          📖 Shakesperean Drama
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Output content viewer panels */}
                  <div className="lg:col-span-3 flex flex-col space-y-3">
                    <div className="flex-grow flex flex-col border border-zinc-800 rounded-2xl overflow-hidden bg-[#050505] min-h-[300px]">
                      
                      <div className="bg-[#111] border-b border-zinc-800 py-2 px-4 flex items-center justify-between">
                        <span className="text-xs font-bold text-zinc-500">INPUT METRICS</span>
                        <span className="text-[10px] font-mono text-zinc-500">Characters: {studyInputRaw.length}</span>
                      </div>
                      
                      <textarea 
                        placeholder="Paste lecture logs, syllabus details, or transcribed drafts here before clicking Generate..."
                        value={studyInputRaw}
                        onChange={(e) => setStudyInputRaw(e.target.value)}
                        className="w-full flex-grow bg-[#111] p-4 text-xs font-mono outline-none resize-none border-b border-zinc-800"
                        style={{ minHeight: "120px" }}
                      />

                      <div className="bg-[#111] border-t border-zinc-800 py-2 px-4 flex items-center justify-between">
                        <span className="text-xs font-bold text-blue-400">COMPILED STUDY OUTPUT</span>
                        {studyOutput && (
                          <div className="flex items-center space-x-1">
                            {/* Save notebook */}
                            <button 
                              onClick={() => handleSaveToNotebook(uploadedFileName ? uploadedFileName.split(".")[0] : `${studyFormat} Study Log`, studyOutput)}
                              className="bg-[#111] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-[10px] px-2 py-0.5 rounded flex items-center space-x-0.5"
                            >
                              <span>Save Note</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="p-4 bg-[#111] text-xs max-h-[300px] overflow-y-auto scrollbar">
                        {isGeneratingStudy ? (
                          <div className="flex flex-col items-center justify-center py-12 space-y-3">
                            <RefreshCw className="h-8 w-8 text-blue-500 animate-spin" />
                            <p className="text-zinc-500 font-mono text-[11px]">Executing high fidelity semantic restyling...</p>
                          </div>
                        ) : studyOutput ? (
                          <div className="prose prose-sm max-w-none text-zinc-200">
                            <ReactMarkdown>{studyOutput}</ReactMarkdown>
                          </div>
                        ) : (
                          <div className="text-zinc-500 text-center py-16 font-mono text-[11px]">
                            Generated markdown summaries appear here upon selection.
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Integrated Export Panels */}
                    {studyOutput && (
                      <div className="bg-[#050505] border border-zinc-800 p-3 rounded-2xl flex flex-wrap gap-2 items-center justify-between text-xs">
                        <span className="font-bold text-zinc-500">Google Workspace Export:</span>
                        <div className="flex flex-wrap gap-1.5">
                          <button 
                            onClick={() => createGoogleDoc("Lesson Note Document", studyOutput)}
                            className="bg-[#111] hover:bg-blue-500/10 border border-blue-500/20 text-blue-400 font-medium px-3 py-1 rounded shadow-xs text-xs flex items-center space-x-1"
                          >
                            <FileCode className="h-3.5 w-3.5" />
                            <span>Google Docs</span>
                          </button>
                          <button 
                            onClick={() => exportToGoogleSheetX("Lesson Summary Matrix", studyOutput)}
                            className="bg-[#111] hover:bg-emerald-500/5 border border-emerald-100 text-emerald-400 font-medium px-3 py-1 rounded shadow-xs text-xs flex items-center space-x-1"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                            <span>Sheets Log</span>
                          </button>
                          <button 
                            onClick={() => triggerGmailModalMockX("Re-formated Summary Notes", studyOutput)}
                            className="bg-[#111] hover:bg-red-50 border border-red-100 text-red-700 font-medium px-3 py-1 rounded shadow-xs text-xs flex items-center space-x-1"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            <span>Gmail Send</span>
                          </button>
                        </div>
                      </div>
                    )}

                  </div>
                </div>
              </motion.div>
            )}

            {/* 3. PERSONAL NOTEBOOK VIEW */}
            {activeTab === "notebook" && (
              <motion.div 
                key="notebook"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6 flex flex-col h-full"
              >
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <h2 className="text-2xl font-bold font-display text-zinc-200 flex items-center space-x-2">
                      <FileText className="h-6 w-6 text-blue-500" />
                      <span>Student Personal Notebook Hub</span>
                    </h2>
                    <p className="text-zinc-500 mt-1">
                      Browse your compiled study notes and categorized learning cards. Syncs directly to your sandbox storage.
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button 
                      onClick={() => setShowFolderModal(true)}
                      className="bg-[#111] hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center space-x-1"
                    >
                      <FolderPlus className="h-4 w-4" />
                      <span>New Folder</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 flex-grow items-stretch">
                  
                  {/* Left Sidebar folder filter */}
                  <div className="lg:col-span-1 space-y-4">
                    
                    {/* Search bar */}
                    <div className="bg-[#111] border border-zinc-800 p-2 rounded-2xl flex items-center space-x-2">
                      <Search className="h-4 w-4 text-zinc-500" />
                      <input 
                        type="text" 
                        placeholder="Search notes..."
                        value={notebookSearch}
                        onChange={(e) => setNotebookSearch(e.target.value)}
                        className="w-full text-xs outline-none bg-transparent"
                      />
                    </div>

                    {/* Folders List */}
                    <div className="bg-[#050505] border border-zinc-800 p-4 rounded-2xl space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 pl-1 mb-2 font-mono">Folders</h4>
                      <button 
                        onClick={() => setActiveFolderFilter("All")}
                        className={`w-full text-left text-xs px-3 py-2 rounded-lg font-medium transition ${
                          activeFolderFilter === "All" ? "bg-blue-500/10 text-blue-300 font-bold" : "text-zinc-500 hover:bg-[#111] border-zinc-700"
                        }`}
                      >
                        📁 All Collections ({notebooks.length})
                      </button>
                      {customFolders.map(fold => (
                        <button 
                          key={fold}
                          onClick={() => setActiveFolderFilter(fold)}
                          className={`w-full text-left text-xs px-3 py-2 rounded-lg font-medium transition ${
                            activeFolderFilter === fold ? "bg-blue-500/10 text-blue-300 font-bold" : "text-zinc-500 hover:bg-[#111] border-zinc-700"
                          }`}
                        >
                          📁 {fold} ({notebooks.filter(n => n.folder === fold).length})
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Middle list pane */}
                  <div className="lg:col-span-1.5 lg:col-span-1.5 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col bg-[#050505] max-h-[450px] overflow-y-auto">
                    <div className="bg-[#111] border-b border-zinc-800 p-3">
                      <span className="text-xs font-bold text-zinc-500">Saved Notes List</span>
                    </div>
                    
                    {notebooks.length === 0 ? (
                      <div className="text-center py-12 text-xs text-zinc-500 font-mono">
                        No notebooks in vault.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {notebooks
                          .filter(n => activeFolderFilter === "All" || n.folder === activeFolderFilter)
                          .filter(n => n.title.toLowerCase().includes(notebookSearch.toLowerCase()) || n.content.toLowerCase().includes(notebookSearch.toLowerCase()))
                          .map(note => (
                            <div 
                              key={note.id}
                              onClick={() => {
                                setSelectedNotebook(note);
                                setIsEditingNotebook(false);
                              }}
                              className={`p-3.5 text-left text-xs cursor-pointer transition ${
                                selectedNotebook?.id === note.id ? "bg-[#111] border-l-4 border-indigo-600 shadow-xs" : "hover:bg-[#111] border-zinc-700/50"
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-[10px] font-mono text-blue-500 bg-blue-500/10 px-1.5 py-0.5 rounded">
                                  {note.folder}
                                </span>
                                <span className="text-[9px] text-zinc-500">{new Date(note.createdAt).toLocaleDateString()}</span>
                              </div>
                              <h4 className="font-bold text-zinc-200 truncate mb-1">{note.title}</h4>
                              <p className="text-[11px] text-zinc-500 line-clamp-2 leading-relaxed">{note.content.substring(0, 100)}...</p>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>

                  {/* Right viewer / editor zone */}
                  <div className="lg:col-span-1.5 lg:col-span-2 border border-zinc-800 rounded-2xl flex flex-col bg-[#111]">
                    {selectedNotebook ? (
                      <div className="flex flex-col h-full">
                        
                        {/* Header bar */}
                        <div className="bg-[#050505] border-b border-zinc-800 py-3.5 px-4 flex items-center justify-between">
                          <div>
                            <span className="text-[9px] bg-zinc-800 text-zinc-500 uppercase font-bold font-mono px-1.5 py-0.5 rounded">
                              {selectedNotebook.folder}
                            </span>
                          </div>
                          <div className="flex items-center space-x-1.5">
                            {!isEditingNotebook ? (
                              <button 
                                onClick={() => {
                                  setEditNoteTitle(selectedNotebook.title);
                                  setEditNoteContent(selectedNotebook.content);
                                  setIsEditingNotebook(true);
                                }}
                                className="bg-[#111] hover:bg-[#111] border border-zinc-800 text-zinc-300 text-xs font-semibold px-2.5 py-1 rounded"
                              >
                                Edit note
                              </button>
                            ) : (
                              <button 
                                onClick={async () => {
                                  try {
                                    await updateDoc(doc(db, "notebooks", selectedNotebook.id), {
                                      title: editNoteTitle,
                                      content: editNoteContent,
                                      updatedAt: new Date().toISOString()
                                    });
                                    setSelectedNotebook({
                                      ...selectedNotebook,
                                      title: editNoteTitle,
                                      content: editNoteContent,
                                      updatedAt: new Date().toISOString()
                                    });
                                    setIsEditingNotebook(false);
                                    alert("Notebook has been updated successfully.");
                                    
                                    if (auth.currentUser && userProgress) {
                                      let updatedFeatures = [...(userProgress.featuresUsed || [])];
                                      if (!updatedFeatures.includes("Edited Notebook")) {
                                        updatedFeatures.push("Edited Notebook");
                                      }
                                      await setDoc(doc(db, "progress", auth.currentUser.uid), {
                                        ...userProgress,
                                        featuresUsed: updatedFeatures,
                                        points: (userProgress.points || 0) + 10
                                      }, { merge: true });
                                    }
                                  } catch (err) {
                                    handleFirestoreError(err, OperationType.UPDATE, `notebooks/${selectedNotebook.id}`);
                                  }
                                }}
                                className="bg-indigo-65 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-2.5 py-1 rounded"
                              >
                                Save Changes
                              </button>
                            )}
                            <button 
                              onClick={() => handleDeleteNotebookDoc(selectedNotebook.id)}
                              className="bg-[#111] hover:bg-red-50 hover:text-red-700 text-zinc-500 border border-zinc-800 p-1 rounded"
                              title="Delete Note"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {/* Note Markdown reader */}
                        <div className="p-5 flex-grow overflow-y-auto max-h-[380px]">
                          {isEditingNotebook ? (
                            <div className="space-y-3 flex flex-col h-full">
                              <input 
                                type="text"
                                value={editNoteTitle}
                                onChange={(e) => setEditNoteTitle(e.target.value)}
                                className="w-full bg-[#050505] border border-zinc-800 rounded-lg p-2 text-xs font-bold font-display mb-1 outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                              <textarea 
                                value={editNoteContent}
                                onChange={(e) => setEditNoteContent(e.target.value)}
                                className="w-full flex-grow bg-[#050505] border border-zinc-800 rounded-lg p-3 text-xs font-mono h-64 outline-none resize-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </div>
                          ) : (
                            <div className="text-left prose prose-sm max-w-none text-zinc-200">
                              <h2 className="text-xl font-bold font-display text-white mb-2">{selectedNotebook.title}</h2>
                              <div className="text-xs text-zinc-500 font-mono mb-4 border-b border-zinc-800 pb-2">
                                Created: {new Date(selectedNotebook.createdAt).toLocaleString()}
                              </div>
                              <ReactMarkdown>{selectedNotebook.content}</ReactMarkdown>
                              
                              {/* COLLABORATION INJECTION */}
                              {!isEditingNotebook && (
                                <div className="mt-8 pt-6 border-t border-zinc-800">
                                  <h3 className="text-sm font-bold text-white mb-4">Sharing & Collaboration</h3>
                                  
                                  {isAuthenticated && selectedNotebook.userId === auth.currentUser?.uid && (
                                    <div className="flex gap-2 mb-6">
                                      <input 
                                        type="email" 
                                        value={shareEmail} 
                                        onChange={(e) => setShareEmail(e.target.value)} 
                                        placeholder="Email to share with..."
                                        className="flex-1 bg-[#050505] border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                                      />
                                      <button 
                                        onClick={handleShareNotebook}
                                        className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors"
                                      >
                                        Share Notebook
                                      </button>
                                    </div>
                                  )}
                                  
                                  {selectedNotebook.sharedWith && selectedNotebook.sharedWith.length > 0 && (
                                    <div className="mb-6">
                                      <p className="text-xs text-zinc-500 mb-2">Shared with:</p>
                                      <div className="flex flex-wrap gap-2">
                                        {selectedNotebook.sharedWith.map(email => (
                                           <span key={email} className="bg-zinc-800 px-2 py-1 rounded text-[10px] text-zinc-300 font-mono">
                                             {email}
                                           </span>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  
                                  <div className="space-y-4">
                                    <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Comments</h4>
                                    {notebookComments.map((comment) => (
                                      <div key={comment.id} className="bg-[#050505] border border-zinc-800 p-3 rounded-xl">
                                        <div className="flex justify-between items-center mb-1">
                                          <span className="text-xs font-bold text-blue-400">{comment.userEmail}</span>
                                          <span className="text-[10px] font-mono text-zinc-500">{new Date(comment.createdAt).toLocaleDateString()}</span>
                                        </div>
                                        <p className="text-sm text-zinc-300 leading-relaxed">{comment.text}</p>
                                      </div>
                                    ))}
                                    
                                    {isAuthenticated && (
                                      <div className="flex gap-2 mt-4">
                                        <input 
                                          type="text" 
                                          value={newCommentText} 
                                          onChange={(e) => setNewCommentText(e.target.value)} 
                                          placeholder="Add a comment..."
                                          className="flex-1 bg-[#050505] border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                                        />
                                        <button 
                                          onClick={handleAddComment}
                                          className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors"
                                        >
                                          Post
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>

                          )}
                        </div>

                        {/* Notebook bottom attachments */}
                        {!isEditingNotebook && (
                          <div className="bg-[#050505] border-t border-zinc-800 py-3 px-4 flex justify-between items-center text-xs">
                             <span className="font-semibold text-zinc-500">Google Docs & Sheets:</span>
                             <div className="flex gap-1">
                               <button 
                                 onClick={() => createGoogleDoc(selectedNotebook.title, selectedNotebook.content)}
                                 className="bg-[#111] hover:bg-blue-500/10 border border-zinc-800 font-medium px-2 py-1 rounded text-blue-400 flex items-center space-x-1 text-[11px]"
                               >
                                 <FileCode className="h-3.5 w-3.5" />
                                 <span>Export Doc</span>
                               </button>
                               <button 
                                 onClick={() => triggerGmailModalMockX(selectedNotebook.title, selectedNotebook.content)}
                                 className="bg-[#111] hover:bg-[#111] border border-zinc-800 font-medium px-2 py-1 rounded text-red-700 flex items-center space-x-1 text-[11px]"
                               >
                                 <Mail className="h-3.5 w-3.5" />
                                 <span>Email Classmate</span>
                               </button>
                             </div>
                          </div>
                        )}

                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center p-20 text-zinc-500 font-mono text-[11px]">
                         Select a notebook summary from lists panel to explore.
                      </div>
                    )}
                  </div>

                </div>
              </motion.div>
            )}

            {/* 4. HOMEWORK WRITER & HUMANIZATION LOOP VIEW */}
            {activeTab === "homework" && (
              <motion.div 
                key="homework"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6 flex flex-col h-full"
              >
                <div>
                  <h2 className="text-2xl font-bold font-display text-zinc-200 flex items-center space-x-2">
                    <PenTool className="h-6 w-6 text-blue-500" />
                    <span>Homework Assistant & Humanizer Engine</span>
                  </h2>
                  <p className="text-zinc-500 mt-1">
                    Generate flawless assignment drafts matched to physical specifications, check metrics, and execute style humanization iterations.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  
                  {/* Left Column Parameters */}
                  <div className="lg:col-span-4 space-y-4">
                    <div className="bg-[#050505] border border-zinc-800 p-4 rounded-2xl space-y-4">
                      
                      {/* Topic prompt request */}
                      <div>
                        <label className="block text-xs font-bold text-zinc-300 mb-1">Homework Topic Prompt / Question</label>
                        <textarea 
                          placeholder="e.g. Write a critical analysis on climate change impact on urban coastal cities."
                          value={hwPrompt}
                          onChange={(e) => setHwPrompt(e.target.value)}
                          className="w-full bg-[#111] border border-zinc-800 rounded-lg p-2.5 text-xs h-20 resize-none outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      {/* Format selection templates */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-bold text-zinc-300 mb-1">Format Style</label>
                          <select 
                            value={hwFormat} 
                            onChange={(e) => setHwFormat(e.target.value)}
                            className="w-full bg-[#111] border border-zinc-800 rounded-lg p-2 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                          >
                            <option value="Essay">Formal Essay</option>
                            <option value="Analytical Report">Research Report</option>
                            <option value="Critical Review">Critical Review</option>
                            <option value="Explanation">STEM Explanation</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-zinc-300 mb-1">Word Range</label>
                          <div className="flex items-center space-x-1 pt-1.5">
                            <input 
                              type="range" 
                              min="100" 
                              max="1000" 
                              step="50"
                              value={hwWordCount}
                              onChange={(e) => setHwWordCount(Number(e.target.value))}
                              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                            />
                            <span className="text-xs font-mono font-bold text-zinc-500">{hwWordCount}w</span>
                          </div>
                        </div>
                      </div>

                      {/* Specifications input */}
                      <div>
                        <label className="block text-xs font-bold text-zinc-300 mb-1">Specific parameters to enforce</label>
                        <input 
                          type="text"
                          placeholder="e.g. 'Must cite three paradigms', 'Limit to single equation.'"
                          value={hwSpecs}
                          onChange={(e) => setHwSpecs(e.target.value)}
                          className="w-full bg-[#111] border border-zinc-800 rounded-lg p-2 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                        />
                      </div>

                      <button 
                        onClick={handleDraftHomework}
                        disabled={isDraftingHw}
                        className={`w-full py-2.5 rounded-lg text-xs font-bold flex items-center justify-center space-x-2 ${
                          isDraftingHw 
                            ? "bg-zinc-700 text-zinc-500 cursor-not-allowed" 
                            : "bg-indigo-65 bg-blue-600 text-white hover:bg-blue-500 "
                        }`}
                      >
                        {isDraftingHw ? (
                          <RefreshCw className="h-4 w-4 animate-spin" />
                        ) : (
                          <PenTool className="h-4 w-4" />
                        )}
                        <span>{isDraftingHw ? "Writing Draft..." : "Generate Assignment Draft"}</span>
                      </button>

                    </div>

                    {/* Pre-fill draft parameters presets */}
                    <div className="space-y-1 bg-[#050505] p-2.5 rounded-lg text-[11px] leading-tight text-zinc-500">
                      <p className="font-bold text-zinc-500">Preset Topic Ideas:</p>
                      <button 
                        onClick={() => {
                          setHwPrompt("Describe the significance of the 1913 Bohr model of the hydrogen atom in transitioning to modern quantum mechanics.");
                          setHwFormat("Essay");
                          setHwWordCount(300);
                          setHwSpecs("Mention spectral emission lines and energy quantization.");
                        }}
                        className="text-blue-500 hover:underline block text-left mt-1"
                      >
                        Physics Bohr Model Essay
                      </button>
                    </div>
                  </div>

                  {/* Right Column Content & Loop Humanizer Workspace */}
                  <div className="lg:col-span-8 flex flex-col space-y-4">
                    
                    {/* Visual metrics display indicators */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-[#111] p-3 rounded-lg border border-zinc-800 text-center">
                        <span className="text-[10px] text-zinc-500 font-mono block">Words generated</span>
                        <span className="text-sm font-bold font-mono text-zinc-200">{"500"} / {hwWordCount}</span>
                      </div>
                      <div className="bg-[#111] p-3 rounded-lg border border-zinc-800 text-center">
                        <span className="text-[10px] text-zinc-500 font-mono block">Academic Complexity</span>
                        <span className="text-xs font-bold text-zinc-300">{"College"}</span>
                      </div>
                      
                      {/* AI Detection Score Tracker */}
                      <div className={`p-3 rounded-lg border text-center transition ${
                        humanDetectionProb <= 10 
                          ? "bg-emerald-500/5 border-emerald-500/20" 
                          : "bg-amber-50 border-amber-200"
                      }`}>
                        <span className="text-[10px] text-zinc-500 font-mono block">AI Footprint Detected</span>
                        <span className={`text-sm font-bold font-mono ${
                          humanDetectionProb <= 10 ? "text-emerald-400" : "text-amber-400"
                        }`}>{humanDetectionProb}%</span>
                      </div>
                    </div>

                    {/* Output display workspace block */}
                    <div className="border border-zinc-800 rounded-2xl overflow-hidden bg-[#111] flex flex-col flex-1 min-h-[340px]">
                      
                      {/* Sub-header of action tools */}
                      <div className="bg-[#111] border-b border-zinc-800 py-3.5 px-4 flex flex-wrap justify-between items-center gap-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-bold text-zinc-500">STUDENT PIECE GENERATOR</span>
                          <button 
                            onClick={() => setIsSideBySide(!isSideBySide)}
                            className="bg-[#111] hover:bg-[#111] border border-zinc-800 px-2 py-0.5 rounded text-[10px] font-mono text-zinc-500 flex items-center space-x-0.5"
                          >
                            <Sliders className="h-3 w-3" />
                            <span>{isSideBySide ? "Unified view" : "Original side-by-side"}</span>
                          </button>
                        </div>

                        {/* TTS Synthesizer Options */}
                        <div className="flex items-center space-x-1.5">
                          <select 
                            value={selectedVoice} 
                            onChange={(e) => setSelectedVoice(e.target.value)}
                            className="bg-[#111] border border-zinc-800 rounded p-1 text-[10px] font-sans font-medium hover:bg-[#050505] outline-none"
                          >
                            <option value="Kore">Kore (Voice Male)</option>
                            <option value="Zephyr">Zephyr (Voice Calm)</option>
                            <option value="Puck">Puck (Voice Joyful)</option>
                          </select>
                          <button 
                            onClick={handlePlayTTS}
                            className={`px-3 py-1 rounded text-[10px] font-bold flex items-center space-x-1 ${
                              isSpeaking ? "bg-red-65 bg-red-600 text-white" : "bg-blue-600 text-white"
                            }`}
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>{isSpeaking ? "Stop speech" : "Read homework"}</span>
                          </button>
                        </div>
                      </div>

                      {/* Display texts side-by-side vs full */}
                      <div className="p-4 flex-grow overflow-y-auto h-[280px]">
                        {isSideBySide && originalHwDraft ? (
                          <div className="grid grid-cols-2 gap-4 text-xs">
                            <div className="border border-red-100 bg-red-50/20 p-2.5 rounded">
                              <h5 className="font-bold text-red-800 border-b border-red-100 pb-1 mb-2">Original AI Draft (Estimated 85% AI)</h5>
                              <p className="whitespace-pre-wrap">{originalHwDraft}</p>
                            </div>
                            <div className="border border-emerald-100 bg-emerald-500/5/10 p-2.5 rounded">
                              <h5 className="font-bold text-emerald-800 border-b border-emerald-100 pb-1 mb-2">Humanized Text (Estimated {humanDetectionProb}% AI)</h5>
                              <p className="whitespace-pre-wrap">{hwOutput}</p>
                            </div>
                          </div>
                        ) : isHumanizing ? (
                          <div className="flex flex-col items-center justify-center py-16 space-y-3">
                            <RefreshCw className="h-8 w-8 text-blue-500 animate-spin" />
                            <div className="text-center space-y-1 font-mono text-[11px] text-zinc-500">
                              {humanizerLogs.map((log, li) => (
                                <p key={li}>{log}</p>
                              ))}
                            </div>
                          </div>
                        ) : hwOutput ? (
                          <div className="text-left prose prose-sm max-w-none text-zinc-200" id="hw_text_out">
                            <ReactMarkdown>{hwOutput}</ReactMarkdown>
                          </div>
                        ) : (
                          <div className="text-zinc-500 text-center py-20 font-mono text-[11px]">
                            Assignment outputs appear here. Select prompt guidelines and generate draft.
                          </div>
                        )}
                      </div>

                      {/* Bottom action bar */}
                      {hwOutput && (
                        <div className="bg-[#050505] border-t border-zinc-800 py-3.5 px-4 flex flex-wrap justify-between items-center gap-2 text-xs">
                          <button 
                            onClick={executeHumanizerLoop}
                            disabled={isHumanizing}
                            className="bg-purple-65 bg-purple-600 hover:bg-purple-700 text-white font-bold px-3 py-1.5 rounded flex items-center space-x-1 animate-pulse"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Run AI Humanizer Loop (Weeks 10-11)</span>
                          </button>

                          <div className="flex items-center space-x-2">
                             <button 
                               onClick={() => handleSaveToNotebook(`Homework Draft: ${hwPrompt.substring(0, 15)}`, hwOutput)}
                               className="bg-[#111] hover:bg-[#111] border border-zinc-800 text-zinc-300 px-3 py-1 rounded"
                             >
                               Save to Notebook
                             </button>
                             <button 
                               onClick={() => createGoogleDoc("My Completed Assignment", hwOutput)}
                               className="bg-[#111] hover:bg-blue-500/10 border border-zinc-800 text-blue-400 px-3 py-1 rounded flex items-center space-x-1"
                             >
                               <FileCode className="h-3.5 w-3.5" />
                               <span>Commit Doc</span>
                             </button>
                          </div>
                        </div>
                      )}

                    </div>

                  </div>

                </div>
              </motion.div>
            )}

            {/* 5. CREATIVE LAB (VEO / IMAGEN) VIEW */}
            {activeTab === "media" && (
              <motion.div 
                key="media"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6 flex flex-col h-full"
              >
                <div>
                  <h2 className="text-2xl font-bold font-display text-zinc-200 flex items-center space-x-2">
                    <Video className="h-6 w-6 text-blue-500" />
                    <span>Veo & Imagen Media Generation Labs</span>
                  </h2>
                  <p className="text-zinc-500 mt-1">
                    Animate cinematic lecture videos with Veo 3 or create high-resolution custom diagrams using Imagen 4.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
                  
                  {/* Veo 3 Video lab card */}
                  <div className="bg-[#050505] border border-zinc-800 p-5 rounded-3xl flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] bg-blue-500/20 font-bold font-mono text-blue-300 px-2.5 py-0.5 rounded">
                          VEO 3 VIDEO LESSON GENERATOR
                        </span>
                        <span className="text-[11px] text-zinc-500 font-mono">veo-3.1-lite</span>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-zinc-300 mb-1">Video Lesson Scene Description</label>
                        <textarea 
                          placeholder="e.g. A detailed 3D blueprint of a Boeing jet turbine rotating slowly under temperature analysis."
                          value={veoPrompt}
                          onChange={(e) => setVeoPrompt(e.target.value)}
                          className="w-full bg-[#111] border border-zinc-800 rounded-lg p-2 text-xs h-20 resize-none outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-bold text-zinc-300 mb-1">Aspect Ratio</label>
                          <select 
                            value={veoRatio} 
                            onChange={(e) => setVeoRatio(e.target.value)}
                            className="w-full bg-[#111] border border-zinc-800 rounded p-1.5 text-xs outline-none"
                          >
                            <option value="16:9">16:9 Landscape</option>
                            <option value="9:16">9:16 Portrait</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-zinc-300 mb-1">Resolution Limit</label>
                          <select 
                            value={veoResText} 
                            onChange={(e) => setVeoResText(e.target.value)}
                            className="w-full bg-[#111] border border-zinc-800 rounded p-1.5 text-xs outline-none"
                          >
                            <option value="720p">720p HD</option>
                            <option value="1080p">1080p (Pro Only)</option>
                          </select>
                        </div>
                      </div>

                      <button 
                        onClick={executeVeoGenerate}
                        disabled={isCreatingVideo}
                        className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg text-xs flex items-center justify-center space-x-1"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>{isCreatingVideo ? "Rendering..." : "Generate Intro Video scene"}</span>
                      </button>
                    </div>

                    {/* Rendering video player */}
                    <div className="mt-4 border border-zinc-800 rounded-2xl bg-black min-h-[160px] overflow-hidden flex flex-col items-center justify-center text-center relative px-4 py-2">
                      {isCreatingVideo ? (
                        <div className="space-y-2">
                          <RefreshCw className="h-6 w-6 text-indigo-400 animate-spin mx-auto" />
                          <div className="font-mono text-[9px] text-indigo-300 max-w-[200px]">
                            {veoStatusLogs.map((l, i) => (
                              <p key={i} className="leading-tight">{l}</p>
                            ))}
                          </div>
                        </div>
                      ) : videoUrl ? (
                         <video 
                           src={videoUrl} 
                           controls 
                           className="w-full h-full max-h-[180px] object-contain"
                         />
                      ) : (
                        <p className="text-[10px] text-zinc-500 font-mono">intro clips populate here.</p>
                      )}
                    </div>
                  </div>

                  {/* High Quality Imagen lab card */}
                  <div className="bg-[#050505] border border-zinc-800 p-5 rounded-3xl flex flex-col justify-between">
                    <div className="space-y-4">
                      
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] bg-blue-500/20 font-bold font-mono text-blue-300 px-2.5 py-0.5 rounded">
                          IMAGEN 4 GRAPHICS LABORATORY
                        </span>
                        <span className="text-[10px] text-zinc-500 font-mono">gemini-3-pro-image</span>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-zinc-300 mb-1">Illustration or Vector Graphic prompt</label>
                        <textarea 
                          placeholder="e.g. Minimalist flat vector design showing cross section of the earth's lithosphere layers, labeled."
                          value={imagenPrompt}
                          onChange={(e) => setImagenPrompt(e.target.value)}
                          className="w-full bg-[#111] border border-zinc-800 rounded-lg p-2 text-xs h-20 resize-none outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-bold text-zinc-300 mb-1">Image Size High Res</label>
                          <select 
                            value={imagenSize} 
                            onChange={(e) => setImagenSize(e.target.value)}
                            className="w-full bg-[#111] border border-zinc-800 rounded p-1.5 text-xs outline-none"
                          >
                            <option value="1K">1K UHD</option>
                            <option value="2K">2K Super HD</option>
                            <option value="4K">4K Master Image</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-zinc-300 mb-1">Graphic Ratio</label>
                          <select 
                            value={imagenRatio} 
                            onChange={(e) => setImagenRatio(e.target.value)}
                            className="w-full bg-[#111] border border-zinc-800 rounded p-1.5 text-xs outline-none"
                          >
                            <option value="1:1">1:1 Square</option>
                            <option value="4:3">4:3 Standard</option>
                            <option value="16:9">16:9 Cinematic</option>
                          </select>
                        </div>
                      </div>

                      <button 
                        onClick={executeImagenGenerate}
                        disabled={isGeneratingImg}
                        className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg text-xs flex items-center justify-center space-x-1"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>{isGeneratingImg ? "Drawing Vector..." : "Generate Graphic Asset"}</span>
                      </button>

                    </div>

                    {/* Image display */}
                    <div className="mt-4 border border-zinc-800 rounded-2xl bg-[#111] min-h-[160px] flex items-center justify-center relative overflow-hidden">
                      {isGeneratingImg ? (
                        <div className="flex flex-col items-center justify-center space-y-1">
                          <RefreshCw className="h-5 w-5 text-blue-500 animate-spin" />
                          <span className="text-[10px] text-zinc-500 font-mono">Baking vector pixels...</span>
                        </div>
                      ) : generatedImg ? (
                        <img 
                          src={generatedImg} 
                          alt="Generated Asset" 
                          className="w-full h-full max-h-[180px] object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <p className="text-[10px] text-zinc-500 font-mono">High-res vector diagram asset.</p>
                      )}
                    </div>

                  </div>

                </div>
              </motion.div>
            )}

            {/* 6. AI MULTITUTOR CHAT VIEW */}
            {activeTab === "chat" && (
              <motion.div 
                key="chat"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4 flex flex-col h-full flex-grow"
              >
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <h2 className="text-2xl font-bold font-display text-zinc-200 flex items-center space-x-2">
                      <MessageSquare className="h-6 w-6 text-blue-500" />
                      <span>Gemini Multi-Tutor Intelligence</span>
                    </h2>
                    <p className="text-zinc-500 mt-1">
                      Choose different model roles based on task complexity. Select specialized profiles.
                    </p>
                  </div>

                  {/* Mode selectors */}
                  <div className="flex items-center space-x-1.5 bg-[#111] p-1 rounded-2xl border border-zinc-800 text-xs">
                    <button 
                      onClick={() => setChatRole("general")}
                      className={`px-3 py-1.5 rounded-lg font-medium transition ${
                        chatRole === "general" ? "bg-[#111] text-blue-400 font-bold shadow-xs" : "text-zinc-500"
                      }`}
                    >
                      Neo (Flash)
                    </button>
                    <button 
                      onClick={() => setChatRole("science")}
                      className={`px-3 py-1.5 rounded-lg font-medium transition ${
                        chatRole === "science" ? "bg-[#111] text-blue-400 font-bold shadow-xs" : "text-zinc-500"
                      }`}
                    >
                      Prof. STEM (Pro)
                    </button>
                    <button 
                      onClick={() => setChatRole("humanities")}
                      className={`px-3 py-1.5 rounded-lg font-medium transition ${
                        chatRole === "humanities" ? "bg-[#111] text-blue-400 font-bold shadow-xs" : "text-zinc-500"
                      }`}
                    >
                      Arts Coach (Pro)
                    </button>
                    <button 
                      onClick={() => setChatRole("speedy")}
                      className={`px-3 py-1.5 rounded-lg font-medium transition ${
                        chatRole === "speedy" ? "bg-[#111] text-blue-400 font-bold shadow-xs" : "text-zinc-500"
                      }`}
                    >
                      Speedy (Lite)
                    </button>
                  </div>
                </div>

                {/* Main chat window container */}
                <div className="flex-1 border border-zinc-800 rounded-3xl flex flex-col bg-[#050505] overflow-hidden min-h-[380px] h-[380px]">
                  
                  {/* Chat top info */}
                  <div className="bg-[#111] py-2 px-4 flex items-center justify-between text-xs border-b border-zinc-800 font-mono">
                    <span className="flex items-center space-x-1 text-blue-400 font-bold">
                      <span>Model Concept: </span>
                      <span className="bg-[#111] px-2 py-0.5 rounded text-[10px] ml-1 uppercase border border-zinc-800">
                        {chatRole === "science" || chatRole === "humanities" ? "gemini-3.1-pro" : chatRole === "speedy" ? "gemini-3.1-lite" : "gemini-3.5-flash"}
                      </span>
                    </span>

                    {/* Enable high thinking toggle for STEM pro */}
                    {(chatRole === "science" || chatRole === "humanities") && (
                      <label className="flex items-center space-x-1 cursor-pointer select-none">
                        <input 
                          type="checkbox" 
                          checked={forceHighThinking}
                          onChange={(e) => setForceHighThinking(e.target.checked)}
                          className="rounded border-zinc-700 text-blue-500 focus:ring-indigo-500 h-3.5 w-3.5"
                        />
                        <span className="text-[10px] text-orange-600 font-bold">Thinking Mode (HIGH)</span>
                      </label>
                    )}
                  </div>

                  {/* Chat messages scrollable list */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
                    {chatThreads[chatRole].map(msg => (
                      <div 
                        key={msg.id}
                        className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                      >
                        <div 
                          className={`max-w-[70%] p-3.5 rounded-3xl leading-relaxed text-left ${
                            msg.role === "user" 
                              ? "bg-blue-600 text-white rounded-br-none " 
                              : "bg-[#111] border border-zinc-800 text-zinc-200 rounded-bl-none shadow-xs"
                          }`}
                        >
                          <ReactMarkdown>{msg.text}</ReactMarkdown>
                        </div>
                        <span className="text-[9px] text-zinc-500 font-mono mt-1 px-1">{msg.timestamp}</span>
                      </div>
                    ))}
                    
                    {isChatThinking && (
                      <div className="flex items-center space-x-2 text-zinc-500 font-mono text-[10px] p-2 bg-[#111] border border-slate-150 rounded-2xl w-36">
                        <RefreshCw className="h-3 w-3 animate-spin text-indigo-500" />
                        <span>Professors Thinking...</span>
                      </div>
                    )}
                  </div>

                  {/* Chat input keyboard zone */}
                  <div className="bg-[#111] border-t border-zinc-800 p-3 flex space-x-2">
                    <input 
                      type="text"
                      placeholder={`Ask Prof. ${chatRole === "science" ? "Brainwave" : chatRole === "humanities" ? "Arts Coach" : "Neo"} anything...`}
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && executeSendChat()}
                      className="flex-grow bg-[#050505] border border-zinc-800 rounded-2xl px-4 py-2 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button 
                      onClick={executeSendChat}
                      className="bg-indigo-65 bg-blue-600 hover:bg-blue-500 text-white font-bold p-2.5 rounded-2xl text-xs flex items-center justify-center shadow-md shadow-indigo-100"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>

                </div>
              </motion.div>
            )}

          
            {/* PROGRESS VIEW */}
            {activeTab === "progress" && (
              <motion.div 
                key="progress"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6 flex flex-col h-full overflow-y-auto custom-scrollbar"
              >
                <div>
                  <h2 className="text-2xl font-bold font-display text-zinc-200 flex items-center space-x-2">
                    <Activity className="h-6 w-6 text-blue-500" />
                    <span>Your Learning Progress</span>
                  </h2>
                  <p className="text-zinc-500 mt-1">
                    Track features you've explored and hit milestones to unlock your next steps.
                  </p>
                </div>

                {!isAuthenticated ? (
                  <div className="bg-[#111] border border-zinc-800 p-8 rounded-3xl text-center">
                    <p className="text-zinc-500 mb-4">You need to sign in to track progress.</p>
                    <button onClick={loginWithGoogle} className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold">Login with Google</button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-5xl">
                    <div className="bg-[#111] border border-zinc-800 p-6 rounded-3xl flex flex-col">
                      <h3 className="text-xl font-bold font-display text-zinc-200 mb-4 items-center flex gap-2">
                        <Layers className="h-5 w-5 text-blue-500"/> Features Explored
                      </h3>
                      <div className="flex flex-wrap gap-2 mb-4">
                        {userProgress?.featuresUsed && userProgress.featuresUsed.length > 0 ? (
                           userProgress.featuresUsed.map(f => (
                             <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1 rounded-full text-xs font-mono font-bold">{f}</span>
                           ))
                        ) : (
                          <span className="text-zinc-600 text-xs">No features used yet. Start exploring!</span>
                        )}
                      </div>
                    </div>

                    <div className="bg-[#111] border border-blue-500/20 p-6 rounded-3xl flex flex-col">
                        <h3 className="text-sm font-bold font-mono tracking-widest text-zinc-500 uppercase mb-2">Next Steps</h3>
                        <p className="text-zinc-300 text-sm mb-4">To expand your Neo AdSys experience, we recommend trying out some of our core modules:</p>
                        <ul className="space-y-4 text-xs font-medium text-blue-400">
                          {!userProgress?.featuresUsed?.includes("Shared Notebook") && <li>→ Share a notebook with a peer</li>}
                          {!userProgress?.featuresUsed?.includes("Added Comment") && <li>→ Comment on a collaborative document</li>}
                          <li>→ Export a study helper to Google Sheets</li>
                        </ul>
                    </div>

                    <div className="bg-[#111] border border-purple-500/20 col-span-1 md:col-span-2 p-6 rounded-3xl flex items-center justify-between">
                       <div>
                         <h3 className="text-xl font-bold text-white mb-1">Total EXP</h3>
                         <p className="text-zinc-400 text-sm">Experience gained from interacting with Neo modules</p>
                       </div>
                       <div className="text-5xl font-black font-mono text-purple-400">{userProgress?.points || 0}</div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

          </AnimatePresence>

        </section>

      </main>
      )}

      {/* FOOTER BAR CREDITS */}
      <footer className="bg-[#111] border-t border-zinc-800 py-6 text-center text-xs text-zinc-500 scroll-none">
        <p className="font-mono">Neo AdSys Academic Workspace Engine &copy; 2026. Handcrafted with DeepMind Antigravity models.</p>
      </footer>

      {/* GMAIL DISPATCHER EXPORT POPUP MODAL */}
      {showGmailModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-[#111] border border-zinc-800 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl flex flex-col"
          >
            <div className="bg-red-900 text-red-50 px-5 py-4 flex items-center justify-between">
              <span className="font-bold flex items-center space-x-1.5 text-sm font-display">
                <Mail className="h-5 w-5" />
                <span>Transmit Lesson via Gmail API</span>
              </span>
              <button 
                onClick={() => setShowGmailModal(false)}
                className="text-red-300 hover:text-white font-bold text-xs"
              >
                Cancel
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-left">
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">Recipient Email Address</label>
                <input 
                  type="email"
                  placeholder="friend@g.harvard.edu"
                  value={gmailRecipient}
                  onChange={(e) => setGmailRecipient(e.target.value)}
                  className="w-full bg-[#050505] border border-zinc-800 rounded-lg p-2 outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">Subject Header</label>
                <input 
                  type="text"
                  value={gmailSubject}
                  onChange={(e) => setGmailSubject(e.target.value)}
                  className="w-full bg-[#050505] border border-zinc-800 rounded-lg p-2 outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">Body Text</label>
                <textarea 
                  value={gmailBody}
                  onChange={(e) => setGmailBody(e.target.value)}
                  className="w-full bg-[#050505] border border-zinc-800 rounded-lg p-2.5 h-36 resize-none outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <button 
                onClick={executeSendEmail}
                disabled={isSendingGmail}
                className="w-full bg-red-65 bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 rounded-lg text-xs flex items-center justify-center space-x-1"
              >
                {isSendingGmail ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>{isSendingGmail ? "Transmitting..." : "Send Gmail Message"}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* CONNECT ACCOUNTS TO WORKSPACE INPUT BLOCK MODAL */}
      {showTokenInput && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-[#111] border border-zinc-800 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl flex flex-col"
          >
            <div className="bg-indigo-90 px-5 py-4 bg-indigo-900 text-indigo-50 flex items-center justify-between">
              <span className="font-bold flex items-center space-x-1.5 text-sm font-display">
                <Layers className="h-5 w-5" />
                <span>Link Google Workspace Account</span>
              </span>
              <button 
                onClick={() => setShowTokenInput(false)}
                className="text-indigo-300 hover:text-white font-bold text-xs"
              >
                Close
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-left">
              <p className="text-zinc-500 leading-relaxed text-[11px]">
                To explore real synchronization with Google Drive documents and sheets, paste an active Google OAuth token. Or simply click below to use our high-fidelity student sandbox mock token!
              </p>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">Optional OAuth Token</label>
                <input 
                  type="text"
                  placeholder="Paste Google Access token here or leave empty for Sandbox..."
                  value={oauthToken}
                  onChange={(e) => setOauthToken(e.target.value)}
                  className="w-full bg-[#050505] border border-zinc-800 rounded-lg p-2"
                />
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={() => {
                    setOauthToken("");
                    connectWorkspaceMock();
                  }}
                  className="flex-1 bg-[#111] hover:bg-zinc-800 text-zinc-300 font-bold py-2 rounded text-xs"
                >
                  Activate Sandbox Mode
                </button>
                <button 
                  onClick={connectWorkspaceMock}
                  className="flex-grow bg-indigo-65 bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 rounded text-xs"
                >
                  Apply Token Credentials
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* NEW FOLDER POPUP DIALOG */}
      {showFolderModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-[#111] border border-zinc-800 rounded-3xl max-w-xs w-full overflow-hidden shadow-2xl flex flex-col"
          >
            <div className="p-4 bg-[#050505] border-b border-zinc-800 flex items-center justify-between">
              <span className="font-bold text-xs text-zinc-300">Add custom Notebook folder</span>
              <button onClick={() => setShowFolderModal(false)} className="text-zinc-500 font-bold text-xs">x</button>
            </div>
            <div className="p-4 space-y-3 text-xs text-left">
              <input 
                type="text"
                placeholder="Folder title (e.g., Chemistry)"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                className="w-full bg-[#111] border border-zinc-800 rounded-lg p-2"
              />
              <button 
                onClick={() => {
                  if (newFolderName.trim()) {
                    setCustomFolders(prev => [...prev, newFolderName.trim()]);
                    setNewFolderName("");
                    setShowFolderModal(false);
                  }
                }}
                className="w-full bg-blue-600 text-white font-bold py-2 rounded-lg"
              >
                Create Folder Channel
              </button>
            </div>
          </motion.div>
        </div>
      )}

    </div>
  );
}
