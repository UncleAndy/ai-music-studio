// The explanations behind the "?" in Create, translated (the English texts are in createHelpTexts.ts).
import { tr } from '../../i18n/tr'
import { HELP_TEXTS } from './createHelpTexts'

/** the translated explanation of a control, or undefined when there is none */
export function hp(key: string): string | undefined {
  const t = HELP_TEXTS[key]
  return t ? tr(t) : undefined
}
