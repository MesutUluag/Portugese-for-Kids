import React, { useState, useEffect } from 'react';
import { verbConjugations } from '../data/verbConjugations';
import type { ConjugationRow, SpecialUse } from '../data/verbConjugations';
import { speakText } from '../utils/speech';
import '../styles/ConjugationModal.scss';

interface Props {
  verb: string;
  initialLevel: 'a1' | 'a2';
  language: 'en' | 'tr';
  onClose: () => void;
}

// Fixed futuro próximo prefixes per pronoun (same order as ConjugationRow)
const FP_PREFIXES = ['vou', 'vais', 'vai', 'vamos', 'vão'];
// Fixed ação contínua prefixes
const AC_PREFIXES = ['estou a', 'estás a', 'está a', 'estamos a', 'estão a'];
// Matching reflexive clitics per pronoun row
const REFLEXIVE_CLITICS = ['-me', '-te', '-se', '-nos', '-se'];

function formatPeriphrasticInfinitive(infinitive: string, rowIndex: number): string {
  if (infinitive.endsWith('-me')) {
    return `${infinitive.slice(0, -3)}${REFLEXIVE_CLITICS[rowIndex] ?? '-me'}`;
  }
  return infinitive;
}

function AudioBtn({ form }: { form: string }) {
  return (
    <button
      className="conj-audio-btn"
      aria-label={`Speak ${form}`}
      onClick={(e) => {
        e.stopPropagation();
        speakText(form, { rate: 0.65 });
      }}
    >
      🔊
    </button>
  );
}

interface A1TableProps {
  rows: ConjugationRow[];
  infinitive: string;
  exPresente: string;
  exFuturo: string;
  exContinua: string;
  exPresenteEn: string;
  exFuturoEn: string;
  exContinuaEn: string;
  exPresenteTr: string;
  exFuturoTr: string;
  exContinuaTr: string;
  specialUse?: SpecialUse;
  language: 'en' | 'tr';
}

function A1Table({ rows, infinitive, exPresente, exFuturo, exContinua, exPresenteEn, exFuturoEn, exContinuaEn, exPresenteTr, exFuturoTr, exContinuaTr, specialUse, language }: A1TableProps) {
  const isTr = language === 'tr';

  const presenteHint  = isTr ? '🟢 Şu an / Her zaman'  : '🟢 Right now / Always';
  const futuroHint    = isTr ? '🔜 Yakın gelecek'       : '🔜 Near future';
  const continuaHint  = isTr ? '🔁 Devam eden eylem'    : '🔁 Ongoing action';

  return (
    <>
    <div className="conj-table-wrapper">
      <table className="conj-table">
        <thead>
          <tr>
            <th>PRONOME</th>
            <th>
              PRESENTE
              <span className="conj-th-hint">{presenteHint}</span>
            </th>
            <th>
              FUTURO PRÓXIMO
              <span className="conj-th-hint">{futuroHint}</span>
            </th>
            <th>
              AÇÃO CONTÍNUA
              <span className="conj-th-hint">{continuaHint}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const inf = formatPeriphrasticInfinitive(infinitive, i);
            const fp = `${FP_PREFIXES[i]} ${inf}`;
            const ac = `${AC_PREFIXES[i]} ${inf}`;
            return (
              <tr key={row.pronoun}>
                <td className="conj-pronoun">{row.pronoun}</td>
                <td className="conj-form">
                  {row.form} <AudioBtn form={row.form} />
                </td>
                <td className="conj-form">
                  {fp} <AudioBtn form={fp} />
                </td>
                <td className="conj-form">
                  {ac} <AudioBtn form={ac} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    <div className="conj-examples-row">
      <span className="conj-example">
        <span className="conj-example-text">{`💬 ${exPresente}`}<AudioBtn form={exPresente} /></span>
        <span className="conj-example-translation">{isTr ? exPresenteTr : exPresenteEn}</span>
      </span>
      <span className="conj-example">
        <span className="conj-example-text">{`💬 ${exFuturo}`}<AudioBtn form={exFuturo} /></span>
        <span className="conj-example-translation">{isTr ? exFuturoTr : exFuturoEn}</span>
      </span>
      <span className="conj-example">
        <span className="conj-example-text">{`💬 ${exContinua}`}<AudioBtn form={exContinua} /></span>
        <span className="conj-example-translation">{isTr ? exContinuaTr : exContinuaEn}</span>
      </span>
    </div>

    {specialUse && (
      <div className="conj-special-use">
        <div className="conj-special-use-header">
          <span className="conj-special-use-formula">{specialUse.formula}</span>
          <span className="conj-special-use-desc">
            {language === 'tr' ? specialUse.descTr : specialUse.descEn}
          </span>
        </div>
        <div className="conj-special-use-examples">
          {specialUse.examples.map((ex) => (
            <span key={ex.pt} className="conj-example">
              <span className="conj-example-text">{`💬 ${ex.pt}`}<AudioBtn form={ex.pt} /></span>
              <span className="conj-example-translation">
                {language === 'tr' ? ex.tr : ex.en}
              </span>
            </span>
          ))}
        </div>
      </div>
    )}
    </>
  );
}

interface A2TableProps {
  perfeito: ConjugationRow[];
  imperfeito: ConjugationRow[];
  exPerfeito: string;
  exPerfeitoEn: string;
  exPerfeitoTr: string;
  exImperfeito: string;
  exImperfeitoEn: string;
  exImperfeitoTr: string;
  language: 'en' | 'tr';
}

function A2Table({
  perfeito,
  imperfeito,
  exPerfeito,
  exPerfeitoEn,
  exPerfeitoTr,
  exImperfeito,
  exImperfeitoEn,
  exImperfeitoTr,
  language,
}: A2TableProps) {
  const isTr = language === 'tr';

  const perfeitoHint   = isTr ? '🎯 Bitmiş / Dün'         : '🎯 Completed / Yesterday';
  const imperfeitoHint = isTr ? '🔄 Alışkanlık / Geçmiş'  : '🔄 Habit / Past';

  return (
    <>
      <div className="conj-table-wrapper">
        <table className="conj-table">
          <thead>
            <tr>
              <th>PRONOME</th>
              <th>
                PRETÉRITO PERFEITO
                <span className="conj-th-hint">{perfeitoHint}</span>
              </th>
              <th>
                PRETÉRITO IMPERFEITO
                <span className="conj-th-hint">{imperfeitoHint}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {perfeito.map((row, i) => (
              <tr key={row.pronoun}>
                <td className="conj-pronoun">{row.pronoun}</td>
                <td className="conj-form">
                  {row.form} <AudioBtn form={row.form} />
                </td>
                <td className="conj-form">
                  {imperfeito[i].form} <AudioBtn form={imperfeito[i].form} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="conj-examples-row">
        <span className="conj-example">
          <span className="conj-example-text">{`💬 ${exPerfeito}`}<AudioBtn form={exPerfeito} /></span>
          <span className="conj-example-translation">{isTr ? exPerfeitoTr : exPerfeitoEn}</span>
        </span>
        <span className="conj-example">
          <span className="conj-example-text">{`💬 ${exImperfeito}`}<AudioBtn form={exImperfeito} /></span>
          <span className="conj-example-translation">{isTr ? exImperfeitoTr : exImperfeitoEn}</span>
        </span>
      </div>
    </>
  );
}

export default function ConjugationModal({ verb, initialLevel, language, onClose }: Props): React.ReactElement | null {
  const [activeLevel, setActiveLevel] = useState<'a1' | 'a2'>(initialLevel);

  // Sync level when a different verb/level is opened without unmounting
  useEffect(() => {
    setActiveLevel(initialLevel);
  }, [verb, initialLevel]);

  const data = verbConjugations[verb];
  if (!data) return null;

  const isTr = language === 'tr';
  const verbDisplay = verb.toUpperCase();

  return (
    <div className="conjugation-backdrop" onClick={onClose}>
      <div
        className="conjugation-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header row ─────────────────────────────────────────────── */}
        <div className="conjugation-header-row">
          <span className="conjugation-verb-pill">
            {verbDisplay}: Conjugações ({activeLevel.toUpperCase()} {isTr ? 'Seviyesi' : 'Level'})
          </span>

          <div className="conj-header-levels">
            <button
              className={`verb-level-btn${activeLevel === 'a1' ? ' verb-level-btn--active' : ''}`}
              onClick={() => setActiveLevel('a1')}
            >
              A1
            </button>
            <button
              className={`verb-level-btn${activeLevel === 'a2' ? ' verb-level-btn--active' : ''}`}
              onClick={() => setActiveLevel('a2')}
            >
              A2
            </button>
          </div>

          <button className="conjugation-close" onClick={onClose} aria-label="Close">
            <span>×</span>
          </button>
        </div>

        {/* ── A1 content ─────────────────────────────────────────────── */}
        {activeLevel === 'a1' && (
          <div className="conj-content">
            <A1Table
              rows={data.a1.presente}
              infinitive={data.infinitive ?? verb}
              exPresente={data.a1.exPresente}
              exFuturo={data.a1.exFuturo}
              exContinua={data.a1.exContinua}
              exPresenteEn={data.a1.exPresenteEn}
              exFuturoEn={data.a1.exFuturoEn}
              exContinuaEn={data.a1.exContinuaEn}
              exPresenteTr={data.a1.exPresenteTr}
              exFuturoTr={data.a1.exFuturoTr}
              exContinuaTr={data.a1.exContinuaTr}
              specialUse={data.a1.specialUse}
              language={language}
            />
          </div>
        )}

        {/* ── A2 content ─────────────────────────────────────────────── */}
        {activeLevel === 'a2' && (
          <div className="conj-content">
            <A2Table
              perfeito={data.a2.preteritoPerfeito}
              imperfeito={data.a2.preteritoImperfeito}
              exPerfeito={data.a2.exPerfeito}
              exPerfeitoEn={data.a2.exPerfeitoEn}
              exPerfeitoTr={data.a2.exPerfeitoTr}
              exImperfeito={data.a2.exImperfeito}
              exImperfeitoEn={data.a2.exImperfeitoEn}
              exImperfeitoTr={data.a2.exImperfeitoTr}
              language={language}
            />

            <div className="conj-table-wrapper" style={{ marginTop: '10px' }}>
              <table className="conj-table">
                <thead>
                  <tr>
                    <th>FÓRMULA DE USO</th>
                    <th>PARTICÍPIO PASSADO</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="conj-pronoun conj-pronoun--wrap">
                      Ter / Estar + <strong>{data.a2.participioPassado}</strong>
                    </td>
                    <td className="conj-form">
                      {data.a2.participioPassado} <AudioBtn form={data.a2.participioPassado} />
                      <span className="conj-pp-hint">
                        {isTr ? '(geçmiş ortaç)' : '(past participle)'}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="conj-examples-row">
              <span className="conj-example">
                <span className="conj-example-text">
                  {`💬 ${data.a2.exParticipio}`}
                  <AudioBtn form={data.a2.exParticipio} />
                </span>
                <span className="conj-example-translation">
                  {isTr ? data.a2.exParticipioTr : data.a2.exParticipioEn}
                </span>
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
