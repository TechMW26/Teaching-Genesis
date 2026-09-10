import { type Role, educators, managers } from "./policy";
export type Field = {
  key: string;
  label: string;
  type?: "textarea" | "date" | "number" | "select";
  options?: string[];
  required?: boolean;
};
export type Module = {
  key: string;
  name: string;
  eyebrow: string;
  description: string;
  icon: string;
  read: Role[];
  write: Role[];
  fields: Field[];
};
const all: Role[] = [
  "superadmin",
  "org_admin",
  "coordinator",
  "teacher",
  "parent",
  "student",
];
const f = (
  key: string,
  label: string,
  type?: Field["type"],
  options?: string[],
): Field => ({ key, label, type, options, required: true });
export const modules: Module[] = [
  {
    key: "curriculum",
    name: "Pathshala",
    eyebrow: "Curriculum & lesson plans",
    description:
      "Turn the syllabus into clear, purposeful lessons. Plan by grade, subject and learning objective.",
    icon: "BookOpen",
    read: all,
    write: educators,
    fields: [
      f("title", "Lesson title"),
      f("grade", "Class / grade"),
      f("subject", "Subject"),
      f("chapter", "Chapter"),
      f("objective", "Learning objective", "textarea"),
      f("content", "Teaching notes & board content", "textarea"),
      f("status", "Review status", "select", [
        "draft",
        "in_review",
        "approved",
      ]),
    ],
  },
  {
    key: "periods",
    name: "Class Live",
    eyebrow: "Timetable & period logs",
    description:
      "A complete teaching rhythm: recap, teach, check, practise and wrap. Record what the class learned.",
    icon: "Calendar",
    read: all,
    write: educators,
    fields: [
      f("title", "Period title"),
      f("classId", "Class ID"),
      f("date", "Date", "date"),
      f("subject", "Subject"),
      f("phase", "Phase", "select", [
        "recap",
        "teach",
        "check",
        "practice",
        "wrap",
        "completed",
      ]),
      f("content", "Board notes & period outcome", "textarea"),
    ],
  },
  {
    key: "doubts",
    name: "Doubt Box",
    eyebrow: "Every question matters",
    description:
      "Ask in your own words. Questions that need a human stay in the teacher queue until resolved.",
    icon: "MessageCircle",
    read: all,
    write: [...educators, "student"],
    fields: [
      f("title", "Your question"),
      f("subject", "Subject"),
      f("content", "Details", "textarea"),
      f("status", "Status", "select", ["open", "escalated", "resolved"]),
    ],
  },
  {
    key: "assessments",
    name: "Abhyas",
    eyebrow: "Practice & assessments",
    description:
      "Create classwork, homework and quizzes, with printable questions and clear marking guidance.",
    icon: "ClipboardList",
    read: all,
    write: educators,
    fields: [
      f("title", "Assessment title"),
      f("grade", "Class / grade"),
      f("subject", "Subject"),
      f("date", "Due date", "date"),
      f("content", "Questions", "textarea"),
      f("rubric", "Marking guidance", "textarea"),
    ],
  },
  {
    key: "mastery",
    name: "Level Up",
    eyebrow: "Learning progress",
    description:
      "Record evidence of understanding and give every learner a practical next step.",
    icon: "TrendingUp",
    read: all,
    write: educators,
    fields: [
      f("title", "Topic"),
      f("studentId", "Student account ID"),
      f("score", "Mastery score (0–100)", "number"),
      f("content", "Evidence & next steps", "textarea"),
    ],
  },
  {
    key: "values",
    name: "Sanskar",
    eyebrow: "Values & life skills",
    description:
      "A daily space for kindness, civic sense and life skills. Publish only reviewed, age-appropriate content.",
    icon: "Heart",
    read: all,
    write: educators,
    fields: [
      f("title", "Activity title"),
      f("grade", "Class / grade"),
      f("content", "Story, discussion or activity", "textarea"),
      f("status", "Review status", "select", [
        "draft",
        "in_review",
        "approved",
      ]),
    ],
  },
  {
    key: "careers",
    name: "Kaam Ready",
    eyebrow: "Ready for the world",
    description:
      "Practical activities for communication, digital literacy, careers and workplace confidence.",
    icon: "Compass",
    read: all,
    write: educators,
    fields: [
      f("title", "Activity title"),
      f("grade", "Class / grade"),
      f("content", "Activity & resources", "textarea"),
      f("status", "Review status", "select", [
        "draft",
        "in_review",
        "approved",
      ]),
    ],
  },
  {
    key: "parents",
    name: "Parent Connect",
    eyebrow: "Home & school, connected",
    description:
      "Keep a shared record of progress briefings and parent meetings. External messaging requires a configured delivery service.",
    icon: "Users",
    read: [...educators, "parent"],
    write: [...educators, "parent"],
    fields: [
      f("title", "Briefing or meeting"),
      f("studentId", "Student account ID"),
      f("date", "Date", "date"),
      f("content", "Message", "textarea"),
    ],
  },
  {
    key: "attendance",
    name: "Attendance",
    eyebrow: "School Desk",
    description:
      "Record attendance through a supervised register and make absence visible to the right people.",
    icon: "UserCheck",
    read: all,
    write: educators,
    fields: [
      f("title", "Register / period"),
      f("studentId", "Student account ID"),
      f("date", "Date", "date"),
      f("status", "Attendance", "select", [
        "present",
        "absent",
        "late",
        "excused",
      ]),
    ],
  },
  {
    key: "staff",
    name: "School Desk",
    eyebrow: "School operations",
    description:
      "Coordinate school notices, service requests and the academic calendar in one place.",
    icon: "School",
    read: all,
    write: managers,
    fields: [
      f("title", "Notice or request"),
      f("date", "Date", "date"),
      f("category", "Category", "select", [
        "notice",
        "calendar",
        "service_request",
        "committee",
      ]),
      f("content", "Details", "textarea"),
    ],
  },
  {
    key: "resources",
    name: "Teacher Assist",
    eyebrow: "Your preparation space",
    description:
      "Build classroom-ready lesson ideas, worksheets and differentiated activities with your AI teacher.",
    icon: "Sparkles",
    read: educators,
    write: educators,
    fields: [
      f("title", "Resource title"),
      f("subject", "Subject"),
      f("grade", "Class / grade"),
      f("content", "Resource content", "textarea"),
    ],
  },
  {
    key: "safety",
    name: "Guardrail",
    eyebrow: "Care & accountability",
    description:
      "Record concerns, assign a named adult and track resolution. Emergency concerns need direct human action.",
    icon: "ShieldCheck",
    read: educators,
    write: educators,
    fields: [
      f("title", "Concern"),
      f("studentId", "Student account ID"),
      f("assignedTo", "Responsible adult account ID"),
      f("priority", "Priority", "select", ["normal", "high", "urgent"]),
      f("content", "Details & action", "textarea"),
      f("status", "Status", "select", ["open", "in_progress", "resolved"]),
    ],
  },
];
export function getModule(key: string) {
  return modules.find((m) => m.key === key);
}
