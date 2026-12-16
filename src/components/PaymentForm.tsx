import { motion } from 'motion/react';
import { ArrowRight, CalendarDays, LockKeyhole, UserRound } from 'lucide-react';
import type { PaymentFormApi } from '../hooks/usePaymentForm';
import type { Currency } from '../types';
import { CURRENCIES, formatMoney, parseAmount } from '../utils/amount';
import { expiryYearsFromNow } from '../utils/expiry';
import { fadeRise, motionTokens, springs, staggerContainer } from '../utils/motion';
import { CardInput } from './CardInput';
import { FormField } from './FormField';

interface PaymentFormProps {
  form: PaymentFormApi;
  autoFocusFirstField?: boolean;
  /** The CVV field doubles as the card-flip trigger. */
  onCvvFocus?: () => void;
  onCvvBlur?: () => void;
}

/**
 * Presentational payment form. All values/validation come from
 * usePaymentForm, so this component stays free of business logic.
 */
export function PaymentForm({
  form,
  autoFocusFirstField = false,
  onCvvFocus,
  onCvvBlur,
}: PaymentFormProps) {
  const { values, visibleErrors, cardType } = form;
  const currency = CURRENCIES[values.currency];

  const fillTestCard = () => {
    form.setFieldValue('cardholderName', 'Ada Lovelace');
    form.setFieldValue('cardNumber', '4242424242424242');
    form.setFieldValue('expiry', expiryYearsFromNow(3));
    form.setFieldValue('cvv', '123');
    form.setFieldValue('amount', '1250.50');
  };

  return (
    <motion.form
      className="payment-form"
      onSubmit={form.handleSubmit}
      noValidate
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
    >
      <motion.header className="stage-heading" variants={fadeRise}>
        <div className="stage-heading__row">
          <div>
            <p className="eyebrow">Checkout</p>
            <h2>Payment details</h2>
          </div>
          <button type="button" className="test-card-btn" onClick={fillTestCard}>
            Fill test card
          </button>
        </div>
        <p className="stage-heading__text">
          Enter your card details – every field is validated as you type.
        </p>
      </motion.header>

      <motion.div className="payment-form__fields" variants={staggerContainer}>
        <motion.div variants={fadeRise}>
          <FormField
            field="cardholderName"
            label="Cardholder name"
            value={values.cardholderName}
            onChange={(value) => form.setFieldValue('cardholderName', value)}
            onBlur={() => form.blurField('cardholderName')}
            error={visibleErrors.cardholderName}
            placeholder="As printed on your card"
            autoComplete="cc-name"
            autoFocus={autoFocusFirstField}
            icon={<UserRound size={15} />}
          />
        </motion.div>

        <motion.div variants={fadeRise}>
          <CardInput
            value={values.cardNumber}
            cardType={cardType}
            error={visibleErrors.cardNumber}
            onChange={(value) => form.setFieldValue('cardNumber', value)}
            onBlur={() => form.blurField('cardNumber')}
          />
        </motion.div>

        <motion.div className="field-row" variants={fadeRise}>
          <FormField
            field="expiry"
            label="Expiry date"
            value={values.expiry}
            onChange={(value) => form.setFieldValue('expiry', value)}
            onBlur={() => form.blurField('expiry')}
            error={visibleErrors.expiry}
            placeholder="MM/YY"
            inputMode="numeric"
            autoComplete="cc-exp"
            icon={<CalendarDays size={15} />}
          />

          <FormField
            field="cvv"
            label="CVV"
            hint={cardType === 'amex' ? '4 digits' : '3 digits'}
            value={values.cvv}
            onChange={(value) => form.setFieldValue('cvv', value)}
            onBlur={() => {
              form.blurField('cvv');
              onCvvBlur?.();
            }}
            onFocus={onCvvFocus}
            error={visibleErrors.cvv}
            placeholder={cardType === 'amex' ? '1234' : '123'}
            inputMode="numeric"
            autoComplete="cc-csc"
            icon={<LockKeyhole size={15} />}
          />
        </motion.div>

        <motion.div className="field-row field-row--amount" variants={fadeRise}>
          <FormField
            field="amount"
            label="Amount"
            value={values.amount}
            onChange={(value) => form.setFieldValue('amount', value)}
            onBlur={() => form.blurField('amount')}
            error={visibleErrors.amount}
            placeholder="0.00"
            inputMode="decimal"
            prefix={currency.symbol}
          />

          <div className="field field--currency">
            <div className="field__header">
              <label htmlFor="currency">Currency</label>
            </div>
            <div className="field__control">
              <select
                id="currency"
                name="currency"
                value={values.currency}
                onChange={(event) => form.setCurrency(event.target.value as Currency)}
              >
                {(Object.keys(CURRENCIES) as Currency[]).map((code) => (
                  <option key={code} value={code}>
                    {code} {CURRENCIES[code].symbol}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </motion.div>
      </motion.div>

      <motion.div variants={fadeRise}>
        <motion.button
          type="submit"
          className="btn btn--primary btn--block pay-btn"
          disabled={!form.isValid}
          whileHover={form.isValid ? { y: -1 } : undefined}
          whileTap={form.isValid ? { scale: motionTokens.scale.press } : undefined}
          transition={springs.snappy}
        >
          <span>
            {form.isValid
              ? `Pay ${formatMoney(parseAmount(values.amount), values.currency)}`
              : 'Pay securely'}
          </span>
          <ArrowRight size={16} className="pay-btn__arrow" aria-hidden="true" />
        </motion.button>
      </motion.div>

      <motion.p className="payment-form__note" variants={fadeRise}>
        Demo only – the gateway is simulated and no money moves.
      </motion.p>
    </motion.form>
  );
}
