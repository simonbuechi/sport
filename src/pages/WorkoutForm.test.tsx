import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import WorkoutForm from './WorkoutForm';
import { getAppTheme } from '../theme/theme';
import type { Exercise, Program, TrainingTemplate, Workout } from '../types';

const mockCreateWorkout = vi.fn<
    (uid: string, data: Omit<Workout, 'id' | 'userId'>) => Promise<string>
>();
const mockUpdateWorkout = vi.fn<
    (uid: string, id: string, data: Partial<Workout>) => Promise<void>
>();
const mockGetWorkoutById = vi.fn<
    (uid: string, id: string) => Promise<Workout | null>
>();
const mockAdvanceActiveDay = vi.fn();

const mockExercises: Exercise[] = [
    { id: 'ex-bench', name: 'Bench Press', type: 'strength', bodypart: 'Chest', category: 'Barbell', aliases: [] },
    { id: 'ex-row', name: 'Barbell Row', type: 'strength', bodypart: 'Back', category: 'Barbell', aliases: [] },
    { id: 'outdoor-running', name_url: 'outdoor-running', name: 'Outdoor Running', type: 'cardio', bodypart: 'Legs', category: 'Bodyweight', aliases: [] },
];

const mockTemplates: TrainingTemplate[] = [
    {
        id: 'tpl-push',
        userId: 'u1',
        name: 'Upper Push',
        isFavorite: true,
        exercises: [
            {
                exerciseId: 'ex-bench',
                sets: [
                    { id: 'ts-1', weight: 70, reps: 8 },
                    { id: 'ts-2', weight: 70, reps: 8 },
                ],
            },
        ],
    },
    {
        id: 'tpl-pull',
        userId: 'u1',
        name: 'Upper Pull',
        exercises: [
            {
                exerciseId: 'ex-row',
                sets: [{ id: 'ts-3', weight: 65, reps: 10 }],
            },
        ],
    },
];

let mockActiveProgram: Program | null = null;

vi.mock('../context/AuthContext', () => ({
    useAuth: () => ({
        currentUser: { uid: 'u1', email: 'athlete@example.com' },
    }),
}));

vi.mock('../context/ExercisesContext', () => ({
    useExercises: () => ({
        exercises: mockExercises,
        loading: false,
    }),
}));

vi.mock('../context/WorkoutsContext', () => ({
    useWorkouts: () => ({
        entries: [],
        templates: mockTemplates,
        activeProgram: mockActiveProgram,
        advanceActiveDay: mockAdvanceActiveDay,
        loading: false,
    }),
}));

vi.mock('../context/UserProfileContext', () => ({
    useUserProfile: () => ({
        profile: {
            settings: {
                showTimer: true,
                autoFillSets: false,
                enableSupersets: true,
                enableExertionTracking: false,
                exertionMode: 'rpe',
            },
        },
        loading: false,
    }),
}));

vi.mock('../services/db', () => ({
    createWorkout: (...args: [string, Omit<Workout, 'id' | 'userId'>]) => mockCreateWorkout(...args),
    updateWorkout: (...args: [string, string, Partial<Workout>]) => mockUpdateWorkout(...args),
    getWorkoutById: (...args: [string, string]) => mockGetWorkoutById(...args),
}));

const theme = getAppTheme('light');

const renderWorkoutForm = (initialEntry = '/journal/new') => {
    return render(
        <ThemeProvider theme={theme}>
            <MemoryRouter initialEntries={[initialEntry]}>
                <Routes>
                    <Route path="/journal/new" element={<WorkoutForm />} />
                    <Route path="/journal/:id/edit" element={<WorkoutForm />} />
                    <Route path="/journal/:id" element={<div>Saved Workout Details</div>} />
                    <Route path="/journal" element={<div>Journal List</div>} />
                </Routes>
            </MemoryRouter>
        </ThemeProvider>
    );
};

describe('WorkoutForm 2-stage flow', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        mockActiveProgram = null;
        mockCreateWorkout.mockResolvedValue('new-workout-id');
    });

    it('renders Stage 1 setup first (Date, Time, Freestyle & Templates) and hides exercises until chosen', async () => {
        mockActiveProgram = {
            id: 'prog-1',
            userId: 'u1',
            name: 'Upper Lower Split',
            type: 'repetitive',
            isActive: true,
            currentDayIndex: 0,
            days: [{ id: 'd1', dayNumber: 1, templateId: 'tpl-push' }],
        };

        renderWorkoutForm('/journal/new');

        expect(await screen.findByText('When & What are you training?')).toBeInTheDocument();
        expect(screen.getByLabelText(/Date/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/Time/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/Workout Type/i)).toBeInTheDocument();
        expect(screen.getByText('Empty / Freestyle Workout')).toBeInTheDocument();
        expect(screen.getByText(/Today's Program Workout/i)).toBeInTheDocument();
        expect(screen.getByText('Upper Push')).toBeInTheDocument();
        expect(screen.getByText('Upper Pull')).toBeInTheDocument();

        // Exercises & Sets and Session Details are hidden in Stage 1
        expect(screen.queryByText('Exercises & Sets')).not.toBeInTheDocument();
        expect(screen.queryByText('Session Details')).not.toBeInTheDocument();

        // Select Upper Pull template -> transitions to Stage 2
        fireEvent.click(screen.getByText('Upper Pull'));

        expect(await screen.findByText('Exercises & Sets')).toBeInTheDocument();
        expect(screen.getByText('Barbell Row')).toBeInTheDocument();
        expect(screen.getByText('Session Details')).toBeInTheDocument();
        expect(
            screen.getByText('Entering a value will overwrite the automatically measured duration.')
        ).toBeInTheDocument();
    });

    it('skips Stage 1 when launched directly with ?templateId= and strips transient completed flags on save', async () => {
        renderWorkoutForm('/journal/new?templateId=tpl-push');

        expect(await screen.findByText('Exercises & Sets')).toBeInTheDocument();
        expect(screen.getByText('Bench Press')).toBeInTheDocument();
        expect(screen.getAllByText('0/2 sets').length).toBeGreaterThan(0);

        // Toggle first set completed
        const markDoneButtons = screen.getAllByRole('button', { name: /Toggle set completed/i });
        fireEvent.click(markDoneButtons[0]);

        expect(screen.getAllByText('1/2 sets').length).toBeGreaterThan(0);

        // Finish workout and verify transient `completed` property is stripped before Firestore write
        const finishButtons = screen.getAllByRole('button', { name: /Finish Workout/i });
        fireEvent.click(finishButtons[0]);

        await waitFor(() => {
            expect(mockCreateWorkout).toHaveBeenCalledTimes(1);
        });

        const [, savedPayload] = mockCreateWorkout.mock.calls[0];
        expect(savedPayload.templateId).toBe('tpl-push');
        expect(savedPayload.exercises).toHaveLength(1);
        expect(savedPayload.exercises[0].sets).toHaveLength(2);
        for (const persistedSet of savedPayload.exercises[0].sets) {
            expect('completed' in persistedSet).toBe(false);
        }
    });

    it('supports Cardio workout setup, live pace calculation, and saves cardio metrics payload', async () => {
        renderWorkoutForm('/journal/new');

        expect(await screen.findByText('When & What are you training?')).toBeInTheDocument();

        // Switch Workout Type to Cardio
        fireEvent.mouseDown(screen.getByLabelText(/Workout Type/i));
        fireEvent.click(await screen.findByRole('option', { name: 'Cardio' }));

        expect(await screen.findByText('Choose a cardio activity')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Running'));

        expect(await screen.findByText('Cardio Metrics')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(/Duration \(min\)/i), { target: { value: '50' } });
        fireEvent.change(screen.getByLabelText(/Distance \(km\)/i), { target: { value: '10' } });

        expect(screen.getByText(/Avg Pace: 5:00 \/km/i)).toBeInTheDocument();

        const finishButtons = screen.getAllByRole('button', { name: /Finish Workout/i });
        fireEvent.click(finishButtons[0]);

        await waitFor(() => {
            expect(mockCreateWorkout).toHaveBeenCalledTimes(1);
        });

        const [, savedPayload] = mockCreateWorkout.mock.calls[0];
        expect(savedPayload.sessionType).toBe('cardio');
        expect(savedPayload.title).toBe('Running');
        expect(savedPayload.length).toBe(50);
        expect(savedPayload.cardio).toEqual({ activity: 'running', distanceKm: 10 });
        expect(savedPayload.exerciseIds).toEqual(['outdoor-running']);
        expect(savedPayload.exercises).toEqual([]);
    });

    it('supports flexible Other workout with custom fields and saves customMetrics payload', async () => {
        renderWorkoutForm('/journal/new');

        expect(await screen.findByText('When & What are you training?')).toBeInTheDocument();

        // Switch Workout Type to Other
        fireEvent.mouseDown(screen.getByLabelText(/Workout Type/i));
        fireEvent.click(await screen.findByRole('option', { name: 'Other' }));

        fireEvent.change(screen.getByLabelText(/Activity Title/i), { target: { value: 'Bouldering' } });
        fireEvent.click(screen.getByRole('button', { name: /Start Workout/i }));

        expect(await screen.findByText('Custom Fields')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Add Custom Field/i }));

        fireEvent.change(screen.getByLabelText('Label'), { target: { value: 'Routes climbed' } });
        fireEvent.change(screen.getByLabelText('Value'), { target: { value: '14' } });
        fireEvent.change(screen.getByLabelText('Unit (opt.)'), { target: { value: 'routes' } });

        const finishButtons = screen.getAllByRole('button', { name: /Finish Workout/i });
        fireEvent.click(finishButtons[0]);

        await waitFor(() => {
            expect(mockCreateWorkout).toHaveBeenCalledTimes(1);
        });

        const [, savedPayload] = mockCreateWorkout.mock.calls[0];
        expect(savedPayload.sessionType).toBe('other');
        expect(savedPayload.title).toBe('Bouldering');
        expect(savedPayload.exercises).toEqual([]);
        expect(savedPayload.customMetrics).toHaveLength(1);
        expect(savedPayload.customMetrics?.[0]).toMatchObject({
            label: 'Routes climbed',
            value: '14',
            unit: 'routes',
        });
    });
});
