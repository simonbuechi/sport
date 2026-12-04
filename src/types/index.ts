export type ExerciseType = 'strength' | 'cardio' | 'flexibility' | 'other';

export type BodyPart = 'Whole Body' | 'Legs' | 'Back' | 'Shoulders' | 'Chest' | 'Biceps' | 'Triceps' | 'Core' | 'Forearms';

export type ExerciseCategory = 'Bodyweight' | 'Barbell' | 'Dumbbell' | 'Machine' | 'Cable' | 'Kettlebell';

export interface ExerciseLink {
    url: string;
    label?: string;
}

export interface Exercise {
    id: string;
    show?: boolean;
    name: string;
    name_url?: string;
    description?: string;
    type: ExerciseType;
    bodypart: BodyPart;
    category: ExerciseCategory;
    icon_url?: string;
    aliases: string[];
    links?: ExerciseLink[];
    popular?: boolean;
}

export interface MarkedStatus {
    favorite?: boolean;
    notes?: string;
}

export interface WeightEntry {
    id: string; // usually UUID or timestamp string
    date: string; // ISO string 2026-04-02
    weightKg: number;
    bodyFatPercent?: number;
}

export interface MeasurementEntry {
    id: string;
    date: string;
    waist?: number;
    hips?: number;
    neck?: number;
    chest?: number;
    shoulders?: number;
    rightBicep?: number;
    leftBicep?: number;
    rightForearm?: number;
    leftForearm?: number;
    rightThigh?: number;
    leftThigh?: number;
    rightCalf?: number;
    leftCalf?: number;
}

export interface UserProfile {
    uid: string;
    name: string;
    birthYear?: number;
    height?: number; // body height in cm
    notes: string;
    markedExercises?: Record<string, MarkedStatus>; // exerciseId -> status
    weights?: WeightEntry[];
    measurements?: MeasurementEntry[];
    dashboardWidgets?: string[];
    dashboardOrder?: string[];
    settings?: {
        theme?: 'light' | 'dark' | 'system';
        autoFillSets?: boolean;
        showTimer?: boolean;
        language?: string;
        enableExertionTracking?: boolean;
        exertionMode?: 'rpe' | 'rir';
        enableSupersets?: boolean;
    };
    deleted?: boolean;
    deletedAt?: string;
}

export interface ExerciseSet {
    id: string; // Internal management ID
    weight?: number;
    reps?: number;
    durationSeconds?: number; // Hold/work duration in seconds (used by Mobility / timed sets)
    rpe?: number;
    rir?: number;
    notes?: string;
    completed?: boolean; // Transient UI-only flag during active workout drafts (not persisted to Firestore)
}

export interface WorkoutExercise {
    exerciseId: string;
    sets: ExerciseSet[];
    note?: string;
    supersetId?: string;
    supersetNote?: string;
}

export interface TemplateExercise {
    exerciseId: string;
    note?: string;
    sets?: ExerciseSet[];
    supersetId?: string;
    supersetNote?: string;
}

export interface TrainingTemplate {
    id: string;
    userId: string;
    name: string;
    sessionType?: SessionType;
    notes?: string;
    isFavorite?: boolean;
    isArchived?: boolean;
    exercises: TemplateExercise[];
}

export type SessionType = ExerciseType;

export type ProgramType = 'one-time' | 'repetitive';

export interface ProgramDay {
    id: string;
    dayNumber: number; // 1-based index (Day 1, Day 2, etc.)
    date?: string; // Optional fixed calendar date (YYYY-MM-DD) for one-time programs
    templateId?: string | null; // null or undefined indicates a Rest Day
    note?: string; // Optional day note/guidance
}

export interface Program {
    id: string;
    userId: string;
    name: string;
    description?: string;
    type: ProgramType;
    days: ProgramDay[];
    isActive?: boolean;
    startDate?: string; // "YYYY-MM-DD" when program was activated
    currentDayIndex?: number; // 0-based index pointing to current day in days array
    createdAt?: string;
    updatedAt?: string;
}

export interface CardioMetrics {
    activity?: string;
    distanceKm?: number;
    avgPulse?: number;
    elevationM?: number;
    calories?: number;
}

export interface CustomWorkoutMetric {
    id: string;
    label: string;
    value: string;
    unit?: string;
}

export interface Workout {
    id: string;
    userId: string;
    title?: string;
    date: string; // ISO string
    time?: string;
    length?: number; // in minutes
    sessionType?: SessionType;
    intensity?: number; // 1-5
    maxPulse?: number; // Optional max pulse
    comment: string;
    exerciseIds: string[];
    exercises: WorkoutExercise[];
    templateId?: string; // Reference to /users/{userId}/templates/{templateId}
    cardio?: CardioMetrics;
    customMetrics?: CustomWorkoutMetric[];
}

export type ProgramDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type ProgramGoal = 'strength' | 'hypertrophy' | 'endurance' | 'fitness' | 'mobility';

export interface ProgramLibraryExercise {
    exerciseId?: string;
    exerciseName?: string;
    note?: string;
    sets?: ExerciseSet[];
    supersetId?: string;
    supersetNote?: string;
}

export interface ProgramLibraryTemplate {
    name: string;
    notes?: string;
    exercises: ProgramLibraryExercise[];
}

export interface ProgramLibraryDay {
    id: string;
    dayNumber: number;
    templateKey?: string | null;
    note?: string;
}

export interface ProgramLibraryItem {
    id: string;
    name: string;
    description?: string;
    type: ProgramType; // 'repetitive' | 'one-time'
    difficulty?: ProgramDifficulty;
    goal?: ProgramGoal;
    daysPerWeek?: number;
    durationDays?: number;
    days: ProgramLibraryDay[];
    templates?: Record<string, ProgramLibraryTemplate>;
    author?: string;
    createdAt?: string;
    updatedAt?: string;
}
