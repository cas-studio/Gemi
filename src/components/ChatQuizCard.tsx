import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  Award,
  Sparkles,
} from 'lucide-react';
import type { SubjectQuiz } from '../types/index.js';
import { hapticTap, hapticSuccess, hapticError } from '../utils/haptics.js';

interface ChatQuizCardProps {
  quiz: SubjectQuiz;
  theme: 'dark' | 'light';
  onSaveProgress?: (updates: {
    userAnswers: Record<string, number>;
    completed: boolean;
    score: number;
  }) => void;
  onStartNewQuiz?: (prompt: string) => void;
}

export const ChatQuizCard: React.FC<ChatQuizCardProps> = ({
  quiz,
  theme,
  onSaveProgress,
  onStartNewQuiz,
}) => {
  const questions = quiz.questions || [];
  const totalCount = questions.length;

  const [answers, setAnswers] = useState<Record<string, number>>(quiz.userAnswers || {});
  const [completed, setCompleted] = useState<boolean>(Boolean(quiz.completed));
  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    if (quiz.completed) return 0;
    const firstUnanswered = questions.findIndex(
      (q) => quiz.userAnswers?.[q.id] === undefined
    );
    return firstUnanswered >= 0 ? firstUnanswered : 0;
  });
  const [showReview, setShowReview] = useState<boolean>(false);

  useEffect(() => {
    setAnswers(quiz.userAnswers || {});
    setCompleted(Boolean(quiz.completed));
  }, [quiz.id]);

  if (totalCount === 0) return null;

  const isDark = theme === 'dark';
  const currentQ = questions[Math.min(currentIndex, totalCount - 1)];
  const selectedOption = answers[currentQ.id];
  const isAnswered = selectedOption !== undefined;

  const answeredCount = questions.reduce(
    (acc, q) => (answers[q.id] !== undefined ? acc + 1 : acc),
    0
  );
  const currentScore = questions.reduce(
    (acc, q) => (answers[q.id] === q.correctIndex ? acc + 1 : acc),
    0
  );

  const handleSelectOption = (optionIdx: number) => {
    if (isAnswered || completed) return;

    const nextAnswers = { ...answers, [currentQ.id]: optionIdx };
    const nextAnsweredCount = questions.reduce(
      (acc, q) => (nextAnswers[q.id] !== undefined ? acc + 1 : acc),
      0
    );
    const nextScore = questions.reduce(
      (acc, q) => (nextAnswers[q.id] === q.correctIndex ? acc + 1 : acc),
      0
    );
    const allAnswered = nextAnsweredCount >= totalCount;

    if (optionIdx === currentQ.correctIndex) {
      hapticSuccess();
    } else {
      hapticError();
    }

    setAnswers(nextAnswers);
    onSaveProgress?.({
      userAnswers: nextAnswers,
      completed: allAnswered && completed,
      score: nextScore,
    });
  };

  const handleNextOrFinish = () => {
    hapticTap();
    if (currentIndex < totalCount - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setCompleted(true);
      setShowReview(false);
      hapticSuccess();
      onSaveProgress?.({
        userAnswers: answers,
        completed: true,
        score: currentScore,
      });
    }
  };

  const handleRetake = () => {
    hapticTap();
    setAnswers({});
    setCompleted(false);
    setCurrentIndex(0);
    setShowReview(false);
    onSaveProgress?.({
      userAnswers: {},
      completed: false,
      score: 0,
    });
  };

  const accuracyPct = Math.round((currentScore / totalCount) * 100);
  const difficultyLabel =
    quiz.difficulty === 'easy'
      ? 'Easy'
      : quiz.difficulty === 'hard'
      ? 'Hard'
      : 'Medium';

  return (
    <div
      className={`mt-2.5 rounded-2xl border overflow-hidden transition-colors ${
        isDark
          ? 'bg-[#191a1c] border-[#2e2f32] text-[#e3e3e3]'
          : 'bg-[#f8fafd] border-[#dde4ef] text-[#1f1f1f]'
      }`}
    >
      {/* Header with Clean Unboxed Metadata */}
      <div
        className={`px-4 pt-3.5 pb-3 border-b ${
          isDark ? 'border-[#2a2b2e]' : 'border-[#e4eaf3]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold tracking-tight leading-snug text-balance">
              {quiz.topic || `${quiz.subject} Quiz`}
            </h3>
            <p
              className={`mt-1 text-[11px] font-medium tabular-nums flex items-center flex-wrap gap-1.5 ${
                isDark ? 'text-gray-400' : 'text-[#5f6368]'
              }`}
            >
              <span>{quiz.subject}</span>
              <span aria-hidden="true">·</span>
              <span>{difficultyLabel}</span>
              <span aria-hidden="true">·</span>
              <span>
                {totalCount} {totalCount === 1 ? 'Question' : 'Questions'}
              </span>
              <span aria-hidden="true">·</span>
              <span className={isDark ? 'text-[#7daeff]' : 'text-[#1a56db]'}>
                Score {currentScore}/{totalCount}
              </span>
            </p>
          </div>
        </div>

        {/* Smooth Composited Progress Track */}
        <div
          className={`mt-2.5 h-1.5 w-full rounded-full overflow-hidden ${
            isDark ? 'bg-[#282a2c]' : 'bg-[#e3eaf5]'
          }`}
        >
          <div
            className="h-full w-full rounded-full bg-gradient-to-r from-[#4A88F7] to-[#B865D6] origin-left transition-transform duration-300 ease-out"
            style={{
              transform: `scaleX(${Math.max(0.05, answeredCount / totalCount)})`,
            }}
          />
        </div>
      </div>

      {/* Results Summary State */}
      {completed ? (
        <div className="p-4 space-y-3.5">
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
              isDark
                ? 'bg-[#212326] border-[#313338]'
                : 'bg-white border-[#e2e8f2]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  accuracyPct >= 80
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : accuracyPct >= 50
                    ? 'bg-[#4A88F7]/15 text-[#4A88F7]'
                    : 'bg-amber-500/15 text-amber-500'
                }`}
              >
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold tabular-nums">
                  {currentScore} / {totalCount} Correct ({accuracyPct}%)
                </div>
                <p
                  className={`text-xs mt-0.5 leading-snug ${
                    isDark ? 'text-gray-400' : 'text-[#5f6368]'
                  }`}
                >
                  {accuracyPct === 100
                    ? 'Perfect score! Outstanding mastery.'
                    : accuracyPct >= 75
                    ? 'Great job! Solid grasp of this subject.'
                    : accuracyPct >= 50
                    ? 'Good effort! Review the explanations to boost your score.'
                    : 'Keep practicing! Retake the quiz or try another round.'}
                </p>
              </div>
            </div>
          </div>

          {/* Toggle Question Review */}
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setShowReview((prev) => !prev);
            }}
            className={`w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between transition-colors ${
              isDark
                ? 'bg-[#212326] border-[#313338] text-gray-200 hover:bg-[#292b2f]'
                : 'bg-white border-[#dde4ef] text-[#1f1f1f] hover:bg-[#f2f5fa]'
            }`}
          >
            <span>{showReview ? 'Hide Answer Review' : 'Review Questions & Explanations'}</span>
            <ChevronRight
              className={`w-4 h-4 transition-transform ${showReview ? 'rotate-90' : ''}`}
            />
          </button>

          {showReview && (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-0.5 custom-scrollbar">
              {questions.map((q, idx) => {
                const chosen = answers[q.id];
                const isRight = chosen === q.correctIndex;
                return (
                  <div
                    key={q.id}
                    className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                      isDark
                        ? 'bg-[#141517] border-[#2c2d30]'
                        : 'bg-white border-[#e4eaf3]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold leading-snug">
                        {idx + 1}. {q.question}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 shrink-0 font-semibold ${
                          isRight ? 'text-emerald-500' : 'text-rose-500'
                        }`}
                      >
                        {isRight ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Correct</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Missed</span>
                          </>
                        )}
                      </span>
                    </div>
                    <p className={isDark ? 'text-gray-300' : 'text-[#2c3137]'}>
                      Answer: <span className="font-semibold">{q.options[q.correctIndex]}</span>
                      {!isRight && chosen !== undefined && (
                        <span className={isDark ? 'text-rose-400' : 'text-rose-600'}>
                          {' '}
                          · You picked: {q.options[chosen]}
                        </span>
                      )}
                    </p>
                    <p className={isDark ? 'text-gray-400' : 'text-[#5f6368]'}>
                      {q.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRetake}
              className={`flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
                isDark
                  ? 'bg-[#232427] border-[#35373b] text-white hover:bg-[#2d2f33]'
                  : 'bg-white border-[#d6deeb] text-[#1f1f1f] hover:bg-[#f0f4fa]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retake Quiz</span>
            </button>
            {onStartNewQuiz && (
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  onStartNewQuiz(
                    `Give me another ${totalCount}-question ${
                      quiz.difficulty === 'easy'
                        ? 'medium'
                        : quiz.difficulty === 'medium'
                        ? 'hard'
                        : 'hard'
                    } quiz on ${quiz.subject}`
                  );
                }}
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-[#1a56db] hover:bg-[#1e40af] transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Next Round</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Active Question View */
        <div className="p-4 space-y-3.5">
          {/* Interactive Question Index Navigation */}
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[11px] font-semibold tabular-nums ${
                isDark ? 'text-gray-400' : 'text-[#5f6368]'
              }`}
            >
              Question {currentIndex + 1} of {totalCount}
            </span>
            <div className="flex items-center gap-1">
              {questions.map((q, idx) => {
                const ans = answers[q.id];
                const isCurr = idx === currentIndex;
                let btnStyle = isDark
                  ? 'bg-[#26282b] text-gray-400 border-transparent'
                  : 'bg-[#e8edf5] text-[#5f6368] border-transparent';

                if (ans !== undefined) {
                  btnStyle =
                    ans === q.correctIndex
                      ? 'bg-emerald-500/20 text-emerald-500 border-emerald-500/40'
                      : 'bg-rose-500/20 text-rose-500 border-rose-500/40';
                }
                if (isCurr) {
                  btnStyle = isDark
                    ? 'bg-[#4A88F7] text-white border-[#4A88F7]'
                    : 'bg-[#1a56db] text-white border-[#1a56db]';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setCurrentIndex(idx);
                    }}
                    aria-label={`Go to question ${idx + 1}`}
                    className={`w-6 h-6 rounded-lg text-[11px] font-semibold tabular-nums border transition-all ${btnStyle}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Question Text */}
          <p className="text-[13.5px] font-semibold leading-snug">
            {currentQ.question}
          </p>

          {/* 4 Multiple Choice Option Buttons */}
          <div className="space-y-2">
            {currentQ.options.map((opt, oIdx) => {
              const letter = String.fromCharCode(65 + oIdx);
              const isSelected = selectedOption === oIdx;
              const isCorrectOption = oIdx === currentQ.correctIndex;

              let cardClasses = isDark
                ? 'bg-[#212326] border-[#313338] text-gray-100 hover:bg-[#292b2f]'
                : 'bg-white border-[#dce3ef] text-[#1f1f1f] hover:bg-[#f2f6fc]';

              let badgeClasses = isDark
                ? 'bg-[#2d2f34] text-gray-300'
                : 'bg-[#eef2f8] text-[#444746]';

              if (isAnswered) {
                if (isCorrectOption) {
                  cardClasses = isDark
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                    : 'bg-emerald-50 border-emerald-400 text-emerald-950';
                  badgeClasses = 'bg-emerald-500 text-white';
                } else if (isSelected) {
                  cardClasses = isDark
                    ? 'bg-rose-500/15 border-rose-500/50 text-rose-200'
                    : 'bg-rose-50 border-rose-400 text-rose-950';
                  badgeClasses = 'bg-rose-500 text-white';
                } else {
                  cardClasses = isDark
                    ? 'bg-[#1b1c1f] border-[#292b2e] text-gray-500'
                    : 'bg-[#f4f6fa] border-[#e6ebf3] text-gray-400';
                }
              }

              return (
                <button
                  key={oIdx}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelectOption(oIdx)}
                  className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl border text-left text-xs font-medium flex items-center justify-between gap-2.5 transition-all active:scale-[0.99] disabled:cursor-default ${cardClasses}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 ${badgeClasses}`}
                    >
                      {letter}
                    </span>
                    <span className="leading-snug">{opt}</span>
                  </div>

                  {isAnswered && isCorrectOption && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-500 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Correct</span>
                    </span>
                  )}
                  {isAnswered && isSelected && !isCorrectOption && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500 shrink-0">
                      <XCircle className="w-4 h-4" />
                      <span>Incorrect</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Explanation & Next Button */}
          {isAnswered && (
            <div
              className={`p-3 rounded-xl border text-xs leading-relaxed animate-in fade-in duration-150 ${
                isDark
                  ? 'bg-[#141517] border-[#2c2d30] text-gray-300'
                  : 'bg-[#f1f5fb] border-[#dce4f0] text-[#2c3137]'
              }`}
            >
              <span className="font-semibold block mb-0.5">
                {selectedOption === currentQ.correctIndex ? 'Correct!' : 'Explanation'}
              </span>
              {currentQ.explanation}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => {
                hapticTap();
                setCurrentIndex((prev) => Math.max(0, prev - 1));
              }}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 transition-colors disabled:opacity-35 ${
                isDark
                  ? 'bg-[#212326] border-[#313338] text-gray-300 hover:bg-[#2a2c30]'
                  : 'bg-white border-[#dde4ef] text-[#444746] hover:bg-[#f2f5fa]'
              }`}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>

            <button
              type="button"
              disabled={!isAnswered}
              onClick={handleNextOrFinish}
              className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-all active:scale-[0.98] disabled:opacity-40 ${
                isAnswered
                  ? 'bg-[#1a56db] hover:bg-[#1e40af] text-white shadow-sm'
                  : isDark
                  ? 'bg-[#282a2c] text-gray-400'
                  : 'bg-[#e3e9f3] text-[#5f6368]'
              }`}
            >
              <span>
                {currentIndex === totalCount - 1
                  ? answeredCount === totalCount
                    ? 'Finish & View Score'
                    : 'View Summary'
                  : 'Next Question'}
              </span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
