import { useState } from 'react'
import { StatusFooter, Window } from './Demo'
import { StudioIcon } from './StudioIcon'
import {
  canReachRomBuilderOutput,
  computeRomBuilderBudget,
  defaultRomBuilderSelection,
  formatBudgetBytes,
  resolveRomBuilderStep,
  romBuilderFeatures,
  type ComputedWindowBudget,
  type RomBuilderStep,
} from './romBuilderData'
import styles from './Showcase.module.css'

const wizardSteps = [
  { id: 'source', label: 'Source ROM' },
  { id: 'features', label: 'Features & Budget' },
  { id: 'output', label: 'Build & Output' },
] as const

function WindowBar({ window: win }: { window: ComputedWindowBudget }) {
  return (
    <div className={styles.budgetWindow}>
      <div className={styles.budgetWindowHead}>
        <strong>{win.label}</strong>
        <code>{win.range}</code>
        <span>
          {formatBudgetBytes(win.usedBytes)} / {formatBudgetBytes(win.usableBytes)}
        </span>
      </div>
      <div
        className={styles.windowBar}
        role="img"
        aria-label={`${win.label}: ${formatBudgetBytes(win.usedBytes)} used of ${formatBudgetBytes(win.usableBytes)}`}
      >
        {win.segments.map(seg => (
          <i
            key={seg.id}
            title={`${seg.label}: ${formatBudgetBytes(seg.bytes)}`}
            data-kind={seg.kind}
            style={{
              width: `${seg.pct.toFixed(2)}%`,
              backgroundColor: seg.kind === 'excluded' ? undefined : seg.color,
            }}
          />
        ))}
      </div>
      <div className={styles.budgetWindowMeta}>
        <span>Free: {formatBudgetBytes(win.freeBytes)}</span>
        {win.excludedLabel && <span>{win.excludedLabel}</span>}
        {win.hasDynamicPool && <span>Hatched: Dynamic RAM Pool</span>}
      </div>
    </div>
  )
}

export function RomBuilder() {
  const [step, setStep] = useState<RomBuilderStep>(1)
  const [enabledIds, setEnabledIds] = useState<Set<string>>(
    () => new Set(defaultRomBuilderSelection),
  )
  const [focusedId, setFocusedId] = useState<string>(romBuilderFeatures[1].id)

  const budget = computeRomBuilderBudget(enabledIds)
  const canReachOutput = canReachRomBuilderOutput(budget.selectedCount)
  const focused =
    romBuilderFeatures.find(feature => feature.id === focusedId) ?? romBuilderFeatures[0]

  function goToStep(target: RomBuilderStep) {
    setStep(resolveRomBuilderStep(target, budget.selectedCount))
  }

  function toggleFeature(id: string) {
    setFocusedId(id)
    setEnabledIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className={styles.story} data-reveal="">
      <div className={styles.builderWrap}>
        <Window title="Custom ROM Builder" status="Plugin API v1">
          <div className={styles.romBuilder}>
            <nav aria-label="Custom ROM Builder steps">
              <ol className={styles.wizardStepper}>
                {wizardSteps.map((item, idx) => {
                  const stepIdx = idx as RomBuilderStep
                  const isCurrent = step === stepIdx
                  const isDone = stepIdx < step
                  const isDisabled = stepIdx === 2 && !canReachOutput
                  return (
                    <li key={item.id} className={styles.wizardStepSlot}>
                      <button
                        type="button"
                        aria-current={isCurrent ? 'step' : undefined}
                        disabled={isDisabled}
                        className={styles.wizardStepBtn}
                        data-current={isCurrent || undefined}
                        data-done={isDone || undefined}
                        onClick={() => goToStep(stepIdx)}
                      >
                        <span className={styles.wizardStepNum}>{isDone ? '✓' : idx + 1}</span>
                        {item.label}
                      </button>
                      {idx + 1 < wizardSteps.length && (
                        <i className={styles.wizardStepLine} aria-hidden="true" />
                      )}
                    </li>
                  )
                })}
              </ol>
            </nav>

            {step === 0 && (
              <div className={styles.builderStepPage}>
                <div className={styles.builderSourceRow}>
                  <span className={styles.builderFieldLabel}>Source ROM:</span>
                  <span className={styles.pathField}>calibration_stock.bin</span>
                  <span className={styles.dialogBtn}>
                    <StudioIcon name="folderOpen" size={11} /> Browse...
                  </span>
                  <span className={styles.dialogBtn}>From Open ROM</span>
                </div>
                <div className={styles.builderSourceRow}>
                  <span className={styles.builderFieldLabel}>Builder:</span>
                  <b className={styles.confirmCombo}>
                    Demo ECU Pack · RomBuilderProvider (SDK 1.6){' '}
                    <StudioIcon name="down" size={10} />
                  </b>
                </div>
                <div className={styles.builderKv}>
                  <div>
                    <span>Image Size</span>
                    <b>1 MiB (1,048,576 B)</b>
                  </div>
                  <div>
                    <span>SHA-256</span>
                    <b>7A4C91E2D0F83B19</b>
                  </div>
                  <div>
                    <span>Layout Match</span>
                    <em>Demo Layout A · Verified</em>
                  </div>
                  <div>
                    <span>Writable Windows</span>
                    <b>2 Flash (22 KiB usable) · 1 RAM (1,536 B audited)</b>
                  </div>
                  <div>
                    <span>Source Checksums</span>
                    <em>OK (2/2)</em>
                  </div>
                </div>
                <div className={styles.builderCallout} data-tone="ok">
                  <strong>Base image ready</strong>
                  <span>
                    Source ROM verified against the plugin layout manifest. 5 modular features are
                    available for this layout.
                  </span>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className={styles.builderSplit}>
                <div className={styles.builderLeft}>
                  <div className={styles.builderPaneHead}>
                    <strong>Modular Features</strong>
                    <span>
                      {budget.selectedCount} / {romBuilderFeatures.length} selected
                    </span>
                  </div>
                  <div className={styles.builderFeatureList}>
                    {romBuilderFeatures.map(feature => {
                      const checked = enabledIds.has(feature.id)
                      const isFocused = focused.id === feature.id
                      return (
                        <button
                          key={feature.id}
                          type="button"
                          className={styles.builderFeatureRow}
                          data-checked={checked || undefined}
                          data-focused={isFocused || undefined}
                          aria-pressed={checked}
                          onClick={() => toggleFeature(feature.id)}
                        >
                          <span className={styles.builderCheck} aria-hidden="true">
                            {checked ? '✓' : ''}
                          </span>
                          <i
                            className={styles.builderSwatch}
                            style={{ backgroundColor: feature.color }}
                            aria-hidden="true"
                          />
                          <span className={styles.builderFeatureText}>
                            <b>{feature.name}</b>
                            <small>{feature.summary}</small>
                          </span>
                          <span className={styles.builderCost}>
                            +{formatBudgetBytes(feature.flashBytes)}
                            <em>+{feature.ramBytes} B RAM</em>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <div className={styles.builderOptionBox}>
                    <span>Options · {focused.name}</span>
                    <code>{focused.optionSummary}</code>
                  </div>
                </div>

                <div className={styles.builderRight}>
                  <div className={styles.budgetSection}>
                    <div className={styles.budgetHead}>
                      <strong>Flash Budget</strong>
                      <em data-idle={budget.flashUsedBytes === 0 || undefined}>
                        {budget.flashUsedBytes > 0 ? 'OK' : 'Idle'}
                      </em>
                      <span>
                        {formatBudgetBytes(budget.flashUsedBytes)} /{' '}
                        {formatBudgetBytes(budget.flashUsableBytes)}
                      </span>
                    </div>
                    {budget.flashWindows.map(win => (
                      <WindowBar key={win.id} window={win} />
                    ))}
                  </div>

                  <div className={styles.budgetSection}>
                    <div className={styles.budgetHead}>
                      <strong>RAM Budget</strong>
                      <em data-idle={budget.ramUsedBytes === 0 || undefined}>
                        {budget.ramUsedBytes > 0 ? 'OK' : 'Idle'}
                      </em>
                      <span>
                        {formatBudgetBytes(budget.ramUsedBytes)} /{' '}
                        {formatBudgetBytes(budget.ramUsableBytes)}
                      </span>
                    </div>
                    {budget.ramWindows.map(win => (
                      <WindowBar key={win.id} window={win} />
                    ))}
                  </div>

                  <div
                    className={styles.builderCallout}
                    data-tone={budget.selectedCount > 0 ? 'ok' : 'info'}
                  >
                    <strong>
                      {budget.selectedCount > 0 ? 'Ready to build' : 'No features selected'}
                    </strong>
                    <span>
                      {budget.selectedCount > 0
                        ? `Demo Layout A · ${budget.selectedCount} features staged · Checksums updated automatically on build.`
                        : 'Select at least one feature to plan memory allocations and build a custom ROM.'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className={styles.builderStepPage}>
                <div className={styles.builderCallout} data-tone="ok">
                  <strong>Custom ROM built and verified</strong>
                  <span>
                    {budget.selectedCount} features applied · Output SHA-256: 9D3E6B14A82C ·
                    Checksums recalculated and verified (2/2).
                  </span>
                </div>
                <div className={styles.builderKv}>
                  <div>
                    <span>Output Image</span>
                    <b>calibration_stock_custom.bin (1 MiB)</b>
                  </div>
                  <div>
                    <span>Flash Allocation</span>
                    <b>
                      {formatBudgetBytes(budget.flashUsedBytes)} /{' '}
                      {formatBudgetBytes(budget.flashUsableBytes)} used across{' '}
                      {budget.activeFlashWindowCount} audited{' '}
                      {budget.activeFlashWindowCount === 1 ? 'window' : 'windows'}
                    </b>
                  </div>
                  <div>
                    <span>RAM Allocation</span>
                    <b>
                      {formatBudgetBytes(budget.ramUsedBytes)} /{' '}
                      {formatBudgetBytes(budget.ramUsableBytes)} used
                      {budget.hasDynamicPool ? ' (including dynamic pool)' : ''}
                    </b>
                  </div>
                  <div>
                    <span>Checksums</span>
                    <em>Recalculated &amp; verified (2/2)</em>
                  </div>
                </div>
                <div className={styles.builderHandoff}>
                  <span className={styles.dialogBtn}>
                    <StudioIcon name="exportUp" size={11} /> Save .bin
                  </span>
                  <a href="#workspace" className={styles.dialogBtn}>
                    <StudioIcon name="grid3d" size={11} /> Open in ROM Editor
                  </a>
                  <a href="#flashing" className={`${styles.dialogBtn} ${styles.builderPrimaryBtn}`}>
                    <StudioIcon name="chip" size={11} /> Use in Flasher
                  </a>
                </div>
              </div>
            )}

            <div className={styles.builderFoot}>
              <button
                type="button"
                className={styles.dialogBtn}
                disabled={step === 0}
                onClick={() => goToStep(Math.max(0, step - 1) as RomBuilderStep)}
              >
                Back
              </button>
              <span className={styles.builderFootMeta}>
                {budget.selectedCount} features · {formatBudgetBytes(budget.flashUsedBytes)} Flash ·{' '}
                {formatBudgetBytes(budget.ramUsedBytes)} RAM
              </span>
              {step < 2 ? (
                <button
                  type="button"
                  className={`${styles.dialogBtn} ${styles.builderPrimaryBtn}`}
                  disabled={step === 1 && !canReachOutput}
                  onClick={() => goToStep(Math.min(2, step + 1) as RomBuilderStep)}
                >
                  {step === 0 ? 'Continue to Features ->' : 'Build Custom ROM ->'}
                </button>
              ) : (
                <button type="button" className={styles.dialogBtn} onClick={() => goToStep(1)}>
                  Edit Features
                </button>
              )}
            </div>
          </div>
          <StatusFooter
            badge="ROM"
            tone="cyan"
            source="calibration_stock.bin"
            meta={`${budget.selectedCount} features`}
            right={
              budget.selectedCount > 0
                ? step === 2
                  ? 'Build verified'
                  : 'Ready to build'
                : 'Stock image'
            }
          />
        </Window>
      </div>
      <p className={styles.caption}>
        Click any step or toggle features to see Flash and RAM budgets update live. ECU-specific
        patches are supplied by external plugins.
      </p>
    </div>
  )
}
