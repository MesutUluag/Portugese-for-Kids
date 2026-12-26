import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Eye, EyeOff, RotateCcw } from 'lucide-react';
import GameScoreBadge from '../commons/GameScoreBadge';
import ConjugationModal from './ConjugationModal';
import PrepositionModal from './PrepositionModal';
import AdverbModal from './AdverbModal';
import { cancelSpeech, speakAndSchedule } from '../utils/speech';
import {
  buildQuizRound,
  calculateGame9Stars,
  scoreGame9Question,
  VERB_QUIZ_ROUND_SIZE,
  type QuizQuestion,
  type QuizTopicFilter,
  type VerbQuizLevelFilter,
} from '../utils/verbQuizEngine';
import '../styles/Game9.scss';

interface Props {
  onScore: (pts: number) => void;
  language: 'en' | 'tr';
  gameScore?: number;
  recentGain?: number | null;
  gainKey?: number;
}

const SEEN_STORAGE_PREFIX = 'game9_seen_ids_v2_';

function seenStorageKey(level: VerbQuizLevelFilter, topic: QuizTopicFilter): string {
  return `${SEEN_STORAGE_PREFIX}${level}_${topic}`;
}

function loadSeenIds(level: VerbQuizLevelFilter, topic: QuizTopicFilter): Set<string> {
  try {
    const raw = localStorage.getItem(seenStorageKey(level, topic));
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((v): v is string => typeof v === 'string'));
  } catch {
    return new Set();
  }
}

function saveSeenIds(level: VerbQuizLevelFilter, topic: QuizTopicFilter, ids: Set<string>): void {
  try {
    localStorage.setItem(seenStorageKey(level, topic), JSON.stringify([...ids]));
  } catch {
    // localStorage unavailable — non-fatal
  }
}

interface RoundState {
  level: VerbQuizLevelFilter;
  topic: QuizTopicFilter;
  questions: QuizQuestion[];
  cycleReset: boolean;
}

function createRoundState(level: VerbQuizLevelFilter, topic: QuizTopicFilter): RoundState {
  const seen = loadSeenIds(level, topic);
  const { questions, cycleReset } = buildQuizRound(
    { level, topic },
    VERB_QUIZ_ROUND_SIZE,
    seen,
  );
  return { level, topic, questions, cycleReset };
}

export default function Game9({
  onScore,
  language,
  gameScore = 0,
  recentGain = null,
  gainKey,
}: Props): React.ReactElement {
  const isTr = language === 'tr';

  const [levelFilter, setLevelFilter] = useState<VerbQuizLevelFilter>('all');
  const [topicFilter, setTopicFilter] = useState<QuizTopicFilter>('all');
  const [round, setRound] = useState<RoundState>(() => createRoundState('all', 'all'));
  const questions = round.questions;
  const [qIndex, setQIndex] = useState(0);
  const [solved, setSolved] = useState(false);
  const [wrongFlashOpt, setWrongFlashOpt] = useState<string | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [roundDone, setRoundDone] = useState(false);
  const [roundPoints, setRoundPoints] = useState(0);
  const [firstTryCount, setFirstTryCount] = useState(0);

  const solvedRef = useRef(false);
  const mistakesRef = useRef(0);
  const cancelAdvanceRef = useRef<(() => void) | null>(null);
  const wrongTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const prevSeen = loadSeenIds(round.level, round.topic);
    const nextSeen = round.cycleReset ? new Set<string>() : new Set(prevSeen);
    for (const q of round.questions) {
      nextSeen.add(q.id);
    }
    saveSeenIds(round.level, round.topic, nextSeen);
  }, [round]);

  const clearPendingTimers = useCallback(() => {
    if (cancelAdvanceRef.current) {
      cancelAdvanceRef.current();
      cancelAdvanceRef.current = null;
    }
    if (wrongTimerRef.current !== null) {
      clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
  }, []);

  const startNewRound = useCallback(
    (nextLevel: VerbQuizLevelFilter, nextTopic: QuizTopicFilter) => {
      clearPendingTimers();
      cancelSpeech();
      solvedRef.current = false;
      mistakesRef.current = 0;
      setRound(createRoundState(nextLevel, nextTopic));
      setQIndex(0);
      setSolved(false);
      setWrongFlashOpt(null);
      setShowTranslation(false);
      setModalOpen(false);
      setRoundDone(false);
      setRoundPoints(0);
      setFirstTryCount(0);
    },
    [clearPendingTimers],
  );

  useEffect(() => {
    return () => {
      clearPendingTimers();
      cancelSpeech();
    };
  }, [clearPendingTimers]);

  const handleLevelChange = (nextLevel: VerbQuizLevelFilter) => {
    setLevelFilter(nextLevel);
    startNewRound(nextLevel, topicFilter);
  };

  const handleTopicChange = (nextTopic: QuizTopicFilter) => {
    setTopicFilter(nextTopic);
    startNewRound(levelFilter, nextTopic);
  };

  const currentQuestion = questions[qIndex];
  const totalQuestions = questions.length;
  const isVerbOnlyTopic = topicFilter === 'verbs' || topicFilter === 'irregular_verbs';

  const handleOptionClick = (opt: string) => {
    if (!currentQuestion || solved || solvedRef.current || modalOpen || roundDone || opt === wrongFlashOpt) return;

    if (wrongTimerRef.current !== null) {
      clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }

    if (opt === currentQuestion.correctAnswer) {
      solvedRef.current = true;
      const mistakes = mistakesRef.current;
      const pts = scoreGame9Question(currentQuestion.level, mistakes);

      setSolved(true);
      setWrongFlashOpt(null);
      setRoundPoints((prev) => prev + pts);
      if (mistakes === 0) {
        setFirstTryCount((prev) => prev + 1);
      }
      if (pts > 0) {
        onScore(pts);
      }

      const isLastQuestion = qIndex + 1 >= totalQuestions;
      const fullSentence = `${currentQuestion.before}${currentQuestion.correctAnswer}${currentQuestion.after}`
        .replace(/\s+/g, ' ')
        .trim();
      const fallbackMs = Math.max(8000, Math.min(18000, fullSentence.length * 240 + 3000));
      cancelAdvanceRef.current = speakAndSchedule(fullSentence, {
        rate: 0.4,
        postSpeechPauseMs: 350,
        fallbackMs,
        onAdvance: () => {
          cancelAdvanceRef.current = null;
          if (isLastQuestion) {
            setRoundDone(true);
            return;
          }
          solvedRef.current = false;
          mistakesRef.current = 0;
          setQIndex((prev) => prev + 1);
          setSolved(false);
          setWrongFlashOpt(null);
          setShowTranslation(false);
          setModalOpen(false);
        },
      });
    } else {
      mistakesRef.current += 1;
      setWrongFlashOpt(opt);
      wrongTimerRef.current = setTimeout(() => {
        wrongTimerRef.current = null;
        setWrongFlashOpt(null);
      }, 550);
    }
  };

  const stars = calculateGame9Stars(firstTryCount, totalQuestions);
  const resultHeading =
    stars >= 3
      ? isTr
        ? 'Mükemmel!'
        : 'Excellent!'
      : stars === 2
        ? isTr
          ? 'Harika İş!'
          : 'Great Job!'
        : stars === 1
          ? isTr
            ? 'Güzel İlerleme!'
            : 'Nice Progress!'
          : isTr
            ? 'İyi Pratik! 💪'
            : 'Good Practice! 💪';

  const translationText = currentQuestion
    ? isTr
      ? currentQuestion.tr
      : currentQuestion.en
    : '';
  const translationToggleLabel = showTranslation
    ? isTr
      ? 'Çeviriyi gizle'
      : 'Hide translation'
    : isTr
      ? 'Çeviriyi göster'
      : 'Show translation';

  const modalButtonLabel =
    currentQuestion?.modal?.type === 'preposition'
      ? isTr
        ? 'Edat detaylarını aç'
        : 'Open preposition details'
      : currentQuestion?.modal?.type === 'adverb'
        ? isTr
          ? 'Zarf kullanım örneklerini aç'
          : 'Open adverb examples'
        : isTr
          ? 'Fiil çekim detaylarını aç'
          : 'Open verb conjugation details';

  return (
    <div className="game9-container">
      {/* Row 1: Compact Single-Row Filter Controls + Inline Score Badge */}
      <div className="game9-header-row">
        <div className="game9-filters">
          <select
            className="game9-select game9-select--level"
            value={levelFilter}
            onChange={(e) => handleLevelChange(e.target.value as VerbQuizLevelFilter)}
            aria-label={isTr ? 'Seviye seç' : 'Select level'}
          >
            <option value="all">A1 + A2</option>
            <option value="a1">{isVerbOnlyTopic ? 'A1 · Presente' : 'A1'}</option>
            <option value="a2">
              {isVerbOnlyTopic ? (isTr ? 'A2 · Geçmiş' : 'A2 · Past') : 'A2'}
            </option>
          </select>

          <select
            className="game9-select game9-select--topic"
            value={topicFilter}
            onChange={(e) => handleTopicChange(e.target.value as QuizTopicFilter)}
            aria-label={isTr ? 'Konu seç' : 'Select topic'}
          >
            <option value="all">{isTr ? 'Karışık' : 'All Topics'}</option>
            <option value="verbs">{isTr ? 'Tüm Fiiller' : 'All Verbs'}</option>
            <option value="irregular_verbs">
              {isTr ? 'Düzensiz Fiiller' : 'Irregular Verbs'}
            </option>
            <option value="prepositions">{isTr ? 'Edatlar' : 'Prepositions'}</option>
            <option value="adverbs">{isTr ? 'Zarflar' : 'Adverbs'}</option>
            <option value="articles">{isTr ? 'Artikeller' : 'Articles'}</option>
          </select>
        </div>

        <div className="game9-header-meta">
          <GameScoreBadge score={gameScore} recentGain={recentGain} gainKey={gainKey} />
        </div>
      </div>

      {roundDone ? (
        <div className="game9-results" aria-live="polite">
          <div
            className="game9-stars"
            aria-label={isTr ? `${stars} üzerinden 3 yıldız` : `${stars} out of 3 stars`}
          >
            {[1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`game9-star${idx <= stars ? ' game9-star--lit' : ''}`}
                aria-hidden="true"
              >
                ⭐
              </span>
            ))}
          </div>

          <h2 className="game9-results-title">{resultHeading}</h2>
          <p className="game9-results-subtitle">
            {isTr
              ? `${totalQuestions} soru tamamlandı · İlk denemede ${firstTryCount} doğru`
              : `${totalQuestions} questions completed · ${firstTryCount} on first try`}
          </p>

          <div className="game9-results-stats">
            <div className="game9-stat-box game9-stat-box--points">
              <span className="game9-stat-label">
                {isTr ? 'Kazanılan Puan' : 'Points Earned'}
              </span>
              <span className="game9-stat-value">+{roundPoints} ⭐</span>
            </div>
            <div className="game9-stat-box game9-stat-box--accuracy">
              <span className="game9-stat-label">
                {isTr ? 'İlk Deneme' : 'First Try'}
              </span>
              <span className="game9-stat-value">
                {firstTryCount} / {totalQuestions}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="game9-restart-btn"
            onClick={() => startNewRound(levelFilter, topicFilter)}
          >
            <RotateCcw size={18} strokeWidth={2.4} aria-hidden="true" />
            <span>{isTr ? 'Yeni 10 Soru Oyna' : 'Play 10 More Questions'}</span>
          </button>
        </div>
      ) : currentQuestion ? (
        <>
          {/* Row 2: Full-Width 10-Segment Progress Bar + Counter */}
          <div className="game9-progress-row">
            <div
              className="game9-progress-track"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={totalQuestions}
              aria-valuenow={qIndex + 1}
              aria-label={isTr ? 'Sınav ilerlemesi' : 'Quiz progress'}
            >
              {questions.map((q, idx) => {
                const segClass =
                  idx < qIndex || (idx === qIndex && solved)
                    ? 'game9-progress-seg--done'
                    : idx === qIndex
                      ? 'game9-progress-seg--active'
                      : '';
                return <span key={q.id} className={`game9-progress-seg ${segClass}`} />;
              })}
            </div>
            <span className="game9-progress-count">
              {qIndex + 1}/{totalQuestions}
            </span>
          </div>

          {/* Row 3: Boxless Question Area + Top-Right Book Modal Button + Hidden Translation */}
          <div className="game9-question-stage">
            {currentQuestion.modal && (
              <button
                type="button"
                className="game9-book-btn"
                onClick={() => setModalOpen(true)}
                disabled={solved}
                aria-label={modalButtonLabel}
                title={modalButtonLabel}
              >
                <BookOpen size={18} strokeWidth={2.2} />
              </button>
            )}

            <div className="game9-tense-caption">
              {isTr ? currentQuestion.captionTr : currentQuestion.captionEn}
            </div>

            <div className="game9-sentence" aria-live="polite">
              <span>{currentQuestion.before}</span>
              {solved ? (
                <span className="game9-blank-filled">{currentQuestion.correctAnswer}</span>
              ) : (
                <span
                  className="game9-blank-line"
                  aria-label={isTr ? 'boşluk' : 'blank'}
                >
                  &nbsp;
                </span>
              )}
              <span>{currentQuestion.after}</span>
            </div>

            <div className="game9-translation-row" aria-live="polite">
              {showTranslation ? (
                <span className="game9-translation-text">{translationText}</span>
              ) : (
                <button
                  type="button"
                  className="game9-translation-placeholder"
                  onClick={() => setShowTranslation(true)}
                  aria-label={isTr ? 'Çeviriyi göster' : 'Show translation'}
                >
                  ------
                </button>
              )}

              <button
                type="button"
                className={`game9-eye-btn${showTranslation ? ' game9-eye-btn--active' : ''}`}
                onClick={() => setShowTranslation((prev) => !prev)}
                aria-pressed={showTranslation}
                aria-label={translationToggleLabel}
                title={translationToggleLabel}
              >
                {showTranslation ? (
                  <EyeOff size={18} strokeWidth={2.2} />
                ) : (
                  <Eye size={18} strokeWidth={2.2} />
                )}
              </button>
            </div>
          </div>

          {/* Row 4: Clean 2x2 Option Buttons */}
          <div className="game9-options">
            {currentQuestion.options.map((opt) => {
              const isCorrectBtn = solved && opt === currentQuestion.correctAnswer;
              const isWrongBtn = wrongFlashOpt === opt;
              const isDimmed = solved && opt !== currentQuestion.correctAnswer;

              let btnClass = 'game9-opt';
              if (isCorrectBtn) btnClass += ' game9-opt--correct';
              else if (isWrongBtn) btnClass += ' game9-opt--wrong';
              else if (isDimmed) btnClass += ' game9-opt--dimmed';

              return (
                <button
                  key={opt}
                  type="button"
                  className={btnClass}
                  disabled={solved || modalOpen}
                  onClick={() => handleOptionClick(opt)}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </>
      ) : null}

      {modalOpen && currentQuestion?.modal?.type === 'verb' && (
        <ConjugationModal
          verb={currentQuestion.modal.verb}
          initialLevel={currentQuestion.modal.initialLevel}
          language={language}
          onClose={() => setModalOpen(false)}
        />
      )}
      {modalOpen && currentQuestion?.modal?.type === 'preposition' && (
        <PrepositionModal
          group={currentQuestion.modal.group}
          language={language}
          onClose={() => setModalOpen(false)}
        />
      )}
      {modalOpen && currentQuestion?.modal?.type === 'adverb' && (
        <AdverbModal
          word={currentQuestion.modal.word}
          language={language}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
