import { useMemo } from 'react';
import { useAppDispatch } from '../app/hooks';
import { scenarioDrift } from '../features/stowage/scenarioDrift';
import { applyLesson, applyScenario, cargoInPlacement } from '../features/stowage/stowageSlice';
import { validateBayPlan } from '../services/bayValidation';
import { bulkSeconds, paceText } from '../services/cranePace';
import { LESSONS } from '../services/lessons';
import { EXTRA_SCENARIOS, lessonTitle, scenarioChoice } from '../services/scenarioChoices';
import { buildScenario, SCENARIOS, scenarioWarning } from '../services/scenarios';
import { useCalmStowage } from './useCalmStowage';
import { useUi } from './useUi';

/** Ô chọn kịch bản: kịch bản đang chọn, tóm tắt trước khi nạp và kịch bản gốc của hàng đang trên tàu. */
export function useScenarioPicker() {
  const dispatch = useAppDispatch();
  const state = useCalmStowage();
  const { placement, containers, tankFills, ballastFill, density, lift } = state;
  const [chosenId, select] = useUi('scenarioChoice');
  const [animate, setAnimate] = useUi('animateScenario');
  const scenarioId = chosenId ?? state.scenarioId ?? state.lessonId ?? 'ballast';
  const { preset, lesson } = useMemo(() => scenarioChoice(scenarioId), [scenarioId]);
  // Bài học mở từ cửa sổ Bài học có thể không nằm sẵn trong danh sách.
  const lessons = !lesson || EXTRA_SCENARIOS.includes(lesson) ? EXTRA_SCENARIOS : [...EXTRA_SCENARIOS, lesson];

  const preview = useMemo(() => {
    const setup = preset ? buildScenario(preset.id) : lesson!.build();
    const cargo = cargoInPlacement(setup.containers, placement);
    const short = cargo.filter((c) => c.feet === 20).length;
    return { short, long: cargo.length - short, ballast: Math.round(setup.ballastFill * 100), issues: validateBayPlan(setup.containers).length };
  }, [preset, lesson, placement]);

  const activeScenario = SCENARIOS.find((item) => item.id === state.scenarioId);
  const activeLesson = LESSONS.find((item) => item.id === state.lessonId);
  const active = activeScenario ?? activeLesson;
  const activeSetup = useMemo(() => (activeScenario ? buildScenario(activeScenario.id) : activeLesson?.build()), [activeScenario, activeLesson]);
  const drift = useMemo(
    () => (activeSetup && !lift ? scenarioDrift(activeSetup, { containers, tankFills, ballastFill, density }) : ''),
    [activeSetup, containers, tankFills, ballastFill, density, lift],
  );

  return {
    scenario: preset ?? lesson!,
    lessons,
    select,
    preview,
    wrong: scenarioWarning(preset?.id),
    animate,
    setAnimate,
    craneTime: paceText(bulkSeconds(preview.short + preview.long, state.speed || 1)),
    active: active && { title: lessonTitle(active.title), drift },
    apply: () => dispatch(preset ? applyScenario({ id: preset.id, animate }) : applyLesson({ id: lesson!.id, animate })),
  };
}
