import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Word } from '../data/index';
import { cancelSpeech, speakText } from '../utils/speech';
import WordImage from '../commons/WordImage.tsx';
import GameScoreBadge from '../commons/GameScoreBadge.tsx';
import '../styles/Game2.scss';

interface Props {
  onScore: (pts: number) => void;
  language: 'en' | 'tr';
  gameScore?: number;
  recentGain?: number | null;
  gainKey?: number;
}

export default function Game2({
  onScore,
  language,
  gameScore = 0,
  recentGain = null,
  gainKey,
}: Props): React.ReactElement {
  const [words, setWords] = useState<Word[]>([]);
  const [target, setTarget] = useState<Word | null>(null);
  const [options, setOptions] = useState<Word[]>([]);
  const [animClass, setAnimClass] = useState('');
  const [correctPt, setCorrectPt] = useState<string | null>(null);
  const attemptsRef = useRef<number>(0);

  const triggerAnim = (correct: boolean) => {
    setAnimClass(correct ? 'correct-anim' : 'wrong-anim');
    setTimeout(() => setAnimClass(''), 600);
  };

  useEffect(() => {
    import('../data/words').then((m) => setWords(m.kidsWords));
  }, []);

  const load = useCallback(() => {
    if (!words.length) return;
    const t = words[Math.floor(Math.random() * words.length)];
    setTarget(t);
    setCorrectPt(null);
    attemptsRef.current = 0;
    speakText(t.pt);
    const opts: Word[] = [t];
    while (opts.length < 4) {
      const rand = words[Math.floor(Math.random() * words.length)];
      if (!opts.some((o) => o.pt === rand.pt)) opts.push(rand);
    }
    setOptions(opts.sort(() => Math.random() - 0.5));
  }, [words]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => () => { cancelSpeech(); }, []);

  function handleAnswer(opt: Word) {
    if (!target || correctPt) return;
    if (opt.pt === target.pt) {
      setCorrectPt(target.pt);
      triggerAnim(true);
      const points = attemptsRef.current === 0 ? 7 : 5;
      onScore(points);
      speakText(target.pt);
      setTimeout(load, 1000);
    } else {
      attemptsRef.current += 1;
      triggerAnim(false);
      speakText(target.pt);
    }
  }

  return (
    <div className={`game-container ${animClass}`} style={{ display: 'block', borderColor: '#ec4899' }}>
      <GameScoreBadge score={gameScore} recentGain={recentGain} gainKey={gainKey} />
      <h2 style={{ color: '#ec4899', margin: 0 }}>{language === 'tr' ? 'Dinle! 🔊' : 'Tap to Listen! 🔊'}</h2>
      <div className="audio-speaker-btn" onClick={() => target && speakText(target.pt)}>🔊</div>
      <p style={{ color: '#64748b', fontWeight: 'bold', margin: 0 }}>{language === 'tr' ? 'Hangi resmi duydun?' : 'Which picture did you hear?'}</p>
      {target && <p style={{ color: '#64748b', margin: '4px 0 0', fontSize: '14px' }}>{language === 'tr' ? target.tr : target.en}</p>}
      <div className="emoji-options">
        {options.map((opt) => {
          const isCorrect = correctPt === opt.pt;
          return (
            <div
              key={opt.pt}
              className={`emoji-opt ${isCorrect ? 'correct' : ''}`}
              onClick={() => handleAnswer(opt)}
            >
              <WordImage en={opt.en} emoji={opt.emoji} category={opt.category} size={80} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
