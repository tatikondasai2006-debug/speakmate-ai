// Shared by the setup flow now, and by the live room and backend prompts later.
import { CalendarCheck, MessageCircle, Users, Code2, UserRound, MessagesSquare, Coffee, GraduationCap, ClipboardCheck, Building2, Cpu, Lightbulb, MapPin, BookMarked, Briefcase } from "lucide-react";

export const INTERVIEWERS = [
  { id: "male", name: "Arjun", title: "Senior hiring manager", blurb: "Calm and direct. Asks clear questions and gives you time to think.", voiceHint: "male" },
  { id: "female", name: "Meera", title: "HR lead", blurb: "Warm and encouraging. Follows your answers with thoughtful questions.", voiceHint: "female" },
  { id: "panel", name: "Arjun & Meera", title: "2-person panel", blurb: "Both interviewers join together and take turns asking you questions.", voiceHint: "panel" },
];

export const STAGES = { chat: "Everyday conversation", topic: "Topic speaking", feedback: "Feedback and corrections" };
export const stageAt = (seconds) => (seconds < 300 ? "chat" : seconds < 600 ? "topic" : "feedback");

export const CATEGORIES = [
  { id: "daily15", label: "Daily English - 15 minutes", desc: "5 min everyday chat, 5 min topic speaking, 5 min feedback.", icon: CalendarCheck, recommended: true },
  { id: "english", label: "English speaking practice", desc: "Open conversation to build fluency.", icon: MessageCircle },
  { id: "hr", label: "HR mock interview", desc: "Strengths, goals and behavioural questions.", icon: Users },
  { id: "technical", label: "Technical interview", desc: "Concepts and projects from your field.", icon: Code2 },
  { id: "intro", label: "Self-introduction", desc: "Polish your 'Tell me about yourself'.", icon: UserRound },
  { id: "gd", label: "Group discussion", desc: "Practise opinions, agreement and rebuttal.", icon: MessagesSquare },
  { id: "daily", label: "Daily conversation", desc: "Everyday situations, relaxed pace.", icon: Coffee },
  { id: "campus", label: "Campus placement", desc: "Typical fresher rounds at recruiting drives.", icon: GraduationCap },
  { id: "assessment", label: "Communication assessment", desc: "A structured check of your overall level.", icon: ClipboardCheck },
];

export const COACH_MODES = [
  { id: "coach_daily", label: "Daily conversation", desc: "Talk about your day, routine, and plans with a friendly coach.", icon: Coffee, recommended: true },
  { id: "coach_intro", label: "Self-introduction", desc: "Practice introducing yourself clearly and confidently.", icon: UserRound },
  { id: "coach_college", label: "College life", desc: "Discuss classes, campus life, projects, and student experiences.", icon: GraduationCap },
  { id: "coach_tech", label: "Technology discussion", desc: "Explain tech topics, apps, and trends in simple English.", icon: Cpu },
  { id: "coach_explain", label: "Explaining a topic", desc: "Practice explaining an idea step by step.", icon: Lightbulb },
  { id: "coach_situation", label: "Everyday situations", desc: "Role-play shopping, travel, asking for help, and daily tasks.", icon: MapPin },
  { id: "coach_story", label: "Storytelling", desc: "Tell a story or describe an experience in your own words.", icon: BookMarked },
  { id: "coach_professional", label: "Professional communication", desc: "Practice workplace updates, requests, and polite conversation.", icon: Briefcase },
  { id: "coach_interview", label: "Interview communication", desc: "Practice interview answers with friendly coaching, not pressure.", icon: Building2 },
];

export const ALL_PRACTICE = [...CATEGORIES, ...COACH_MODES];

export const LEVELS = [
  { id: "beginner", label: "Beginner", desc: "Short, simple questions. Extra encouragement." },
  { id: "intermediate", label: "Intermediate", desc: "Follow-ups that ask you to explain why." },
  { id: "advanced", label: "Advanced", desc: "Probing, scenario-based questions." },
];

export const DURATIONS = [5, 10, 15, 20];

export const DEFAULT_SETUP = { interviewer: null, category: null, level: "beginner", duration: 10, mode: "interview" };

export const categoryLabel = (id) => ALL_PRACTICE.find((c) => c.id === id)?.label ?? id;
