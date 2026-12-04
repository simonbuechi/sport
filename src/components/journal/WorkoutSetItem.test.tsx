import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import WorkoutSetItem from './WorkoutSetItem';
import { getAppTheme } from '../../theme/theme';
import type { ExerciseSet } from '../../types';

vi.mock('../../context/UserProfileContext', () => ({
    useUserProfile: () => ({
        profile: {
            settings: {
                enableExertionTracking: false,
                exertionMode: 'rpe',
            },
        },
        loading: false,
    }),
}));

const theme = getAppTheme('light');

describe('WorkoutSetItem', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('toggles set completion and flushes typed weight and reps immediately', () => {
        const onUpdateSet = vi.fn();
        const set: ExerciseSet = {
            id: 'set-1',
            weight: 60,
            reps: 10,
            completed: false,
        };

        render(
            <ThemeProvider theme={theme}>
                <WorkoutSetItem
                    exerciseId="ex-bench"
                    set={set}
                    index={0}
                    onUpdateSet={onUpdateSet}
                    onRemoveSet={vi.fn()}
                    onEditNotes={vi.fn()}
                />
            </ThemeProvider>
        );

        const weightInput = screen.getByLabelText(/Weight/i);
        fireEvent.change(weightInput, { target: { value: '62.5' } });

        const markDoneBtn = screen.getByRole('button', { name: /Toggle set completed/i });
        fireEvent.click(markDoneBtn);

        expect(onUpdateSet).toHaveBeenCalledWith('ex-bench', 'set-1', {
            weight: 62.5,
            reps: 10,
            completed: true,
        });
    });

    it('copies previous session weight and reps when tapping the Last session chip', () => {
        const onUpdateSet = vi.fn();
        const set: ExerciseSet = {
            id: 'set-1',
            completed: false,
        };
        const previousSet: ExerciseSet = {
            id: 'prev-1',
            weight: 80,
            reps: 8,
        };

        render(
            <ThemeProvider theme={theme}>
                <WorkoutSetItem
                    exerciseId="ex-bench"
                    set={set}
                    index={0}
                    onUpdateSet={onUpdateSet}
                    onRemoveSet={vi.fn()}
                    onEditNotes={vi.fn()}
                    previousSet={previousSet}
                />
            </ThemeProvider>
        );

        const lastSessionChip = screen.getByText(/Last:\s*80kg\s*×\s*8\s*Reps/i);
        fireEvent.click(lastSessionChip);

        expect(onUpdateSet).toHaveBeenCalledWith('ex-bench', 'set-1', {
            weight: 80,
            reps: 8,
        });
    });

    it('renders Hold (sec) instead of Weight in Mobility mode and flushes durationSeconds on toggle', () => {
        const onUpdateSet = vi.fn();
        const set: ExerciseSet = {
            id: 'set-mob-1',
            completed: false,
        };

        render(
            <ThemeProvider theme={theme}>
                <WorkoutSetItem
                    exerciseId="ex-stretch"
                    set={set}
                    index={0}
                    sessionType="flexibility"
                    onUpdateSet={onUpdateSet}
                    onRemoveSet={vi.fn()}
                    onEditNotes={vi.fn()}
                />
            </ThemeProvider>
        );

        expect(screen.queryByLabelText(/Weight/i)).not.toBeInTheDocument();
        const holdInput = screen.getByLabelText(/Hold \(sec\)/i);
        fireEvent.change(holdInput, { target: { value: '45' } });

        const markDoneBtn = screen.getByRole('button', { name: /Toggle set completed/i });
        fireEvent.click(markDoneBtn);

        expect(onUpdateSet).toHaveBeenCalledWith('ex-stretch', 'set-mob-1', {
            durationSeconds: 45,
            reps: undefined,
            completed: true,
        });
    });
});
