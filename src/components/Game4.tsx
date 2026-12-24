import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Word } from '../data/index';
import { cancelSpeech, speakText } from '../utils/speech';
import WordImage from '../commons/WordImage.tsx';
import GameScoreBadge from '../commons/GameScoreBadge.tsx';
import '../styles/Game4.scss';

interface Props {
  onScore: (pts: number) => void;
  language: 'en' | 'tr';
  gameScore?: number;
  recentGain?: number | null;
  gainKey?: number;
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyzáéíóúãõç';

export default function Game4({
  onScore,
  language,
  gameScore = 0,
  recentGain = null,
  gainKey,
}: Props): React.ReactElement {
  const [words, setWords] = useState<Word[]>([]);
  const [target, setTarget] = useState<Word | null>(null);
  const [blank, setBlank] = useState('');
  const [correctChar, setCorrectChar] = useState('');
  const [options, setOptions] = useState<string[]>([]);
  const [animClass, setAnimClass] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const hasWrongAttemptRef = useRef<boolean>(false);

  useEffect(() => {
    import('../data/words').then((m) => setWords(m.kidsWords));
  }, []);

  const load = useCallback(() => {
    if (!words.length) return;
    const valid = words.filter((w) => w.pt.length >= 3 && !w.pt.includes(' '));
    const t = valid[Math.floor(Math.random() * valid.length)];
    setTarget(t);
    hasWrongAttemptRef.current = false;
    speakText(t.pt);

    const missingIndex = Math.floor(Math.random() * t.pt.length);
    const chars = t.pt.split('');
    const correct = chars[missingIndex];
    chars[missingIndex] = '_';
    setBlank(chars.join(' '));
    setCorrectChar(correct);

    const opts = [correct];
    while (opts.length < 4) {
      const rand = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
      if (!opts.includes(rand)) opts.push(rand);
    }
    setOptions(opts.sort(() => Math.random() - 0.5));
  }, [words]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => () => { cancelSpeech(); }, []);

  function handleAnswer(c: string) {
    if (!target) return;
    if (showSuccess) return;
    if (c === correctChar) {
      setAnimClass('correct-anim');
      setShowSuccess(true);
      setBlank(target.pt.split('').join(' '));
      const points = hasWrongAttemptRef.current ? 5 : 7;
      onScore(points);
      speakText(target.pt);
      setTimeout(() => { setAnimClass(''); setShowSuccess(false); load(); }, 2000);
    } else {
      hasWrongAttemptRef.current = true;
      setAnimClass('wrong-anim');
      speakText(target.pt);
      setTimeout(() => setAnimClass(''), 600);
    }
  }

  return (
    <div className={`game-container ${animClass}`} style={{ display: 'block', borderColor: '#3b82f6' }}>
      <GameScoreBadge score={gameScore} recentGain={recentGain} gainKey={gainKey} />
      <h2 style={{ color: '#3b82f6', margin: 0 }}>✍️ {language === 'tr' ? 'Eksik Harfi Bul' : 'Fill Missing Letter'}</h2>
      <WordImage en={target?.en ?? ''} emoji={target?.emoji ?? '😴'} category={target?.category} size={120} className="game-target" />
      <div className="blank-display">{blank}</div>
      <div className="blank-translation">{language === 'tr' ? (target?.tr ?? '') : (target?.en ?? '')}</div>
      <div className="letter-options">
        {options.map((c) => (
          <button key={c} className={`letter-btn${showSuccess ? ' letter-btn--disabled' : ''}`} onClick={() => handleAnswer(c)}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
