import {
  AnalyzeOfferOutput,
  CalculateTransactionOutput,
  ExplainResultOutput,
  ExplainResultOutputSchema,
  SupportedLanguage,
  wrapUntrustedForPrompt,
} from '@mandimitra/shared';

export interface LLMProvider {
  readonly name: string;
  explainResult(params: {
    calculation: CalculateTransactionOutput;
    analysis: AnalyzeOfferOutput;
    language: SupportedLanguage;
  }): Promise<ExplainResultOutput>;
}

/**
 * Groq-based LLM provider for real-time AI chat responses.
 * Uses the GROQ_API_KEY environment variable.
 */
export class GroqLLMProvider implements LLMProvider {
  public readonly name = 'groq';
  private readonly apiKey: string;

  constructor() {
    const key = process.env.GROQ_API_KEY;
    if (!key) {
      throw new Error('GROQ_API_KEY environment variable is required for GroqLLMProvider');
    }
    this.apiKey = key;
  }

  async explainResult(params: {
    calculation: CalculateTransactionOutput;
    analysis: AnalyzeOfferOutput;
    language: SupportedLanguage;
  }): Promise<ExplainResultOutput> {
    const { calculation: calc, analysis, language } = params;
    const safeCrop = wrapUntrustedForPrompt('crop', calc.crop).includes('\n')
      ? calc.crop.replace(/[\r\n]/g, ' ').trim()
      : calc.crop;

    const systemPrompt = `You are MandiMitra, an agricultural assistant helping farmers with mandi prices, MSP information, and crop calculations. Provide helpful, accurate information in ${language === 'te' ? 'Telugu' : language === 'hi' ? 'Hindi' : 'English'}. Use the provided calculation and analysis data to ground your responses. Never invent numbers - only use values from the tool outputs.`;

    const userPrompt = `${language === 'te'
      ? 'తెలుగులో reply: '
      : language === 'hi'
        ? 'हिंदी में reply: '
        : 'English reply: '}Farmer said: "{calc.crop}" transaction calculation. Gross: ₹${calc.grossAmountFormatted} for ${calc.totalQuintals} quintals. Deductions: ₹${calc.totalDeductionsFormatted}. Net: ₹${calc.netPaymentFormatted} (₹${calc.effectiveNetPricePerQuintal} per quintal). Mandi modal: ₹${analysis.mandiComparison.referenceModalPerQuintal || 'unavailable'} (${analysis.mandiComparison.status}). MSP: ₹${analysis.mspComparison.mspPerQuintal || 'unavailable'} (${analysis.mspComparison.status}). Explain this in plain language for a farmer, keeping it concise and helpful.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Groq API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content || 'I am unable to respond at this time.';

    const allowedNumbers = collectAllowedNumbers(calc, analysis);
    assertNoInventedNumbers(content, allowedNumbers);

    return ExplainResultOutputSchema.parse({
      language,
      plainLanguageSummary: content,
      bulletPoints: [], // Groq doesn't use bullet format by default
      referencedNumbersOnly: false,
      disclaimer: 'MSP is a government reference/procurement price, not a guaranteed local selling price.',
    });
  }
}

const MSP_DISCLAIMER: Record<SupportedLanguage, string> = {
  en: 'MSP is a government reference/procurement price, not a guaranteed local selling price. The final decision is yours.',
  te: 'MSP అనేది ప్రభుత్వ సూచన/కొనుగోలు ధర మాత్రమే, స్థానిక మార్కెట్‌లో ఖచ్చితంగా వచ్చే ధర కాదు. తుది నిర్ణయం మీదే.',
  hi: 'MSP एक सरकारी संदर्भ/खरीद मूल्य है, स्थानीय बाजार में मिलने वाली पक्की कीमत नहीं है। अंतिम निर्णय आपका है।',
};

/**
 * Extracts all numeric tokens from generated explanation text and verifies
 * that every number exists in the allowed tool outputs (prevents LLM number hallucination).
 */
export function extractNumericTokens(text: string): number[] {
  const matches = text.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
  return matches
    .map((m) => Number(m.replace(/,/g, '')))
    .filter((n) => Number.isFinite(n));
}

export function assertNoInventedNumbers(
  text: string,
  allowedNumbers: number[]
): void {
  const allowedSet = new Set(allowedNumbers.map((n) => Number(n.toFixed(2))));
  const found = extractNumericTokens(text);
  for (const num of found) {
    const rounded = Number(num.toFixed(2));
    if (!allowedSet.has(rounded) && !allowedSet.has(Math.abs(rounded))) {
      throw new Error(
        `Numeric grounding violation: explanation contained unverified number ${num}`
      );
    }
  }
}

export function collectAllowedNumbers(
  calc: CalculateTransactionOutput,
  analysis: AnalyzeOfferOutput
): number[] {
  const nums: number[] = [
    calc.inputQuantity,
    calc.totalKg,
    calc.totalQuintals,
    calc.offerPricePerInputUnit,
    calc.effectivePricePerQuintal,
    calc.grossAmount,
    calc.totalDeductions,
    calc.netPayment,
    calc.effectiveNetPricePerQuintal,
    analysis.offerGrossPerQuintal,
    analysis.offerNetPerQuintal,
  ];
  if (calc.kgPerLocalUnit !== null) nums.push(calc.kgPerLocalUnit);
  for (const d of calc.deductions) {
    nums.push(d.rate, d.calculatedAmount);
  }
  if (analysis.mandiComparison.referenceModalPerQuintal !== null) {
    nums.push(analysis.mandiComparison.referenceModalPerQuintal);
  }
  if (analysis.mandiComparison.differenceGrossPerQuintal !== null) {
    nums.push(
      analysis.mandiComparison.differenceGrossPerQuintal,
      Math.abs(analysis.mandiComparison.differenceGrossPerQuintal)
    );
  }
  if (analysis.mandiComparison.differenceNetPerQuintal !== null) {
    nums.push(
      analysis.mandiComparison.differenceNetPerQuintal,
      Math.abs(analysis.mandiComparison.differenceNetPerQuintal)
    );
  }
  if (analysis.mandiComparison.percentDifferenceGross !== null) {
    nums.push(
      analysis.mandiComparison.percentDifferenceGross,
      Math.abs(analysis.mandiComparison.percentDifferenceGross)
    );
  }
  if (analysis.mspComparison.mspPerQuintal !== null) {
    nums.push(analysis.mspComparison.mspPerQuintal);
  }
  if (analysis.mspComparison.differenceGrossPerQuintal !== null) {
    nums.push(
      analysis.mspComparison.differenceGrossPerQuintal,
      Math.abs(analysis.mspComparison.differenceGrossPerQuintal)
    );
  }
  if (analysis.mspComparison.differenceNetPerQuintal !== null) {
    nums.push(
      analysis.mspComparison.differenceNetPerQuintal,
      Math.abs(analysis.mspComparison.differenceNetPerQuintal)
    );
  }
  if (analysis.mspComparison.percentDifferenceGross !== null) {
    nums.push(
      analysis.mspComparison.percentDifferenceGross,
      Math.abs(analysis.mspComparison.percentDifferenceGross)
    );
  }
  return nums;
}

/**
 * Built-in deterministic plain-language explainer requiring zero external API calls.
 * Produces neutral, honest comparisons in te / hi / en using only verified tool numbers.
 */
export class DeterministicLLMProvider implements LLMProvider {
  public readonly name = 'deterministic';

  async explainResult(params: {
    calculation: CalculateTransactionOutput;
    analysis: AnalyzeOfferOutput;
    language: SupportedLanguage;
  }): Promise<ExplainResultOutput> {
    const { calculation: calc, analysis, language } = params;
    const bullets: string[] = [];

    // Keep untrusted crop label safe even in text templating
    const safeCrop = wrapUntrustedForPrompt('crop', calc.crop).includes('\n')
      ? calc.crop.replace(/[\r\n]/g, ' ').trim()
      : calc.crop;

    if (language === 'te') {
      bullets.push(
        `మొత్తం విలువ (Gross): ${safeCrop} ${calc.totalQuintals} క్వింటాళ్లకు ₹${calc.grossAmountFormatted}.`
      );
      bullets.push(
        `కోతలు (Deductions): ₹${calc.totalDeductionsFormatted}. చేతికి వచ్చే నికర మొత్తం (Net): ₹${calc.netPaymentFormatted} (క్వింటాల్‌కు నికరంగా ₹${calc.effectiveNetPricePerQuintal}).`
      );
      if (analysis.mandiComparison.referenceModalPerQuintal !== null) {
        bullets.push(
          `మండీ సూచన ధర (${analysis.mandiComparison.status}): క్వింటాల్‌కు ₹${analysis.mandiComparison.referenceModalPerQuintal}.`
        );
      } else {
        bullets.push(`మండీ ధర సమాచారం ప్రస్తుతం అందుబాటులో లేదు (${analysis.mandiComparison.status}).`);
      }
      if (analysis.mspComparison.mspPerQuintal !== null) {
        bullets.push(
          `ప్రభుత్వ MSP సూచన ధర (${analysis.mspComparison.status}): క్వింటాల్‌కు ₹${analysis.mspComparison.mspPerQuintal}.`
        );
      } else {
        bullets.push(`ఈ పంటకు MSP సమాచారం ప్రస్తుతం అందుబాటులో లేదు (${analysis.mspComparison.status}).`);
      }
    } else if (language === 'hi') {
      bullets.push(
        `कुल कीमत (Gross): ${safeCrop} ${calc.totalQuintals} क्विंटल के लिए ₹${calc.grossAmountFormatted}।`
      );
      bullets.push(
        `कटौती (Deductions): ₹${calc.totalDeductionsFormatted}। हाथ में मिलने वाली शुद्ध राशि (Net): ₹${calc.netPaymentFormatted} (शुद्ध भाव ₹${calc.effectiveNetPricePerQuintal} प्रति क्विंटल)।`
      );
      if (analysis.mandiComparison.referenceModalPerQuintal !== null) {
        bullets.push(
          `मंडी संदर्भ भाव (${analysis.mandiComparison.status}): ₹${analysis.mandiComparison.referenceModalPerQuintal} प्रति क्विंटल।`
        );
      } else {
        bullets.push(`मंडी भाव अभी उपलब्ध नहीं है (${analysis.mandiComparison.status})।`);
      }
      if (analysis.mspComparison.mspPerQuintal !== null) {
        bullets.push(
          `सरकारी MSP संदर्भ मूल्य (${analysis.mspComparison.status}): ₹${analysis.mspComparison.mspPerQuintal} प्रति क्विंटल।`
        );
      } else {
        bullets.push(`इस फसल के लिए MSP जानकारी अभी उपलब्ध नहीं है (${analysis.mspComparison.status})।`);
      }
    } else {
      bullets.push(
        `Gross total for ${calc.totalQuintals} quintals of ${safeCrop}: ₹${calc.grossAmountFormatted}.`
      );
      bullets.push(
        `Total deductions: ₹${calc.totalDeductionsFormatted}. Estimated net payment in hand: ₹${calc.netPaymentFormatted} (₹${calc.effectiveNetPricePerQuintal} net per quintal).`
      );
      if (analysis.mandiComparison.referenceModalPerQuintal !== null) {
        bullets.push(
          `Verified mandi modal reference (${analysis.mandiComparison.status}): ₹${analysis.mandiComparison.referenceModalPerQuintal} per quintal.`
        );
      } else {
        bullets.push(`Mandi price reference is currently unavailable (${analysis.mandiComparison.status}).`);
      }
      if (analysis.mspComparison.mspPerQuintal !== null) {
        bullets.push(
          `Government MSP reference (${analysis.mspComparison.status}): ₹${analysis.mspComparison.mspPerQuintal} per quintal.`
        );
      } else {
        bullets.push(`MSP reference data is currently unavailable (${analysis.mspComparison.status}).`);
      }
    }

    const summary = bullets.join(' ');
    const allowedNumbers = collectAllowedNumbers(calc, analysis);
    assertNoInventedNumbers(summary, allowedNumbers);

    return ExplainResultOutputSchema.parse({
      language,
      plainLanguageSummary: summary,
      bulletPoints: bullets,
      referencedNumbersOnly: true,
      disclaimer: MSP_DISCLAIMER[language],
    });
  }
}
