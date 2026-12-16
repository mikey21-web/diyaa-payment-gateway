import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useState } from 'react';
import { BrandMark } from './components/BrandMark';
import { CardPreview } from './components/CardPreview';
import { CornerChips } from './components/CornerChips';
import { PaymentForm } from './components/PaymentForm';
import { StatusScreen } from './components/StatusScreen';
import { TransactionHistory } from './components/TransactionHistory';
import { usePayment } from './hooks/usePayment';
import { usePaymentForm } from './hooks/usePaymentForm';
import { usePaymentStore } from './store/paymentStore';
import { stageTransition } from './utils/motion';

type MobileView = 'pay' | 'history';

export default function App() {
  const status = usePaymentStore((state) => state.status);
  const attempt = usePaymentStore((state) => state.attempt);
  const historyCount = usePaymentStore((state) => state.history.length);
  const { submitPayment, retryPayment, startOver } = usePayment();
  const [focusForm, setFocusForm] = useState(false);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [mobileView, setMobileView] = useState<MobileView>('pay');

  const form = usePaymentForm({
    onSubmit: (values) => {
      setCardFlipped(false);
      submitPayment(values);
    },
  });

  const handleStartOver = () => {
    form.reset();
    setFocusForm(true);
    setCardFlipped(false);
    setMobileView('pay');
    startOver();
  };

  const handleEditDetails = () => {
    setFocusForm(true);
    setCardFlipped(false);
    setMobileView('pay');
    startOver();
  };

  const stageKey =
    status === 'idle'
      ? 'form'
      : status === 'processing'
        ? `processing-${attempt}`
        : `result-${status}-${attempt}`;

  return (
    <MotionConfig reducedMotion="user">
      <div className="page">
        <div className="ambient-orbs" aria-hidden="true">
          <span className="orb orb--indigo" />
          <span className="orb orb--gold" />
          <span className="orb orb--cyan" />
        </div>

        <motion.header
          className="site-header"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <BrandMark />
          <span className="site-header__status">
            <span className="site-header__dot" aria-hidden="true" />
            Gateway online
          </span>
        </motion.header>

        <main className="checkout" data-mobile-view={mobileView}>
          <div className="mobile-switch" role="group" aria-label="Checkout sections">
            <button
              type="button"
              className="mobile-switch__btn"
              aria-pressed={mobileView === 'pay'}
              onClick={() => setMobileView('pay')}
            >
              Pay
            </button>
            <button
              type="button"
              className="mobile-switch__btn"
              aria-pressed={mobileView === 'history'}
              onClick={() => setMobileView('history')}
            >
              History{historyCount > 0 ? ` (${historyCount})` : ''}
            </button>
          </div>

          <div className="checkout__preview">
            <CardPreview
              values={form.values}
              cardType={form.cardType}
              isProcessing={status === 'processing'}
              flipped={cardFlipped}
              onFlip={() => setCardFlipped((flipped) => !flipped)}
            />
          </div>

          <div className="checkout__stage-wrap">
            <CornerChips />
            <section className="checkout__stage" aria-label="Payment">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={stageKey} className="stage-shell" {...stageTransition}>
                  {status === 'idle' ? (
                    <PaymentForm
                      form={form}
                      autoFocusFirstField={focusForm}
                      onCvvFocus={() => setCardFlipped(true)}
                      onCvvBlur={() => setCardFlipped(false)}
                    />
                  ) : (
                    <StatusScreen
                      onRetry={retryPayment}
                      onEditDetails={handleEditDetails}
                      onStartOver={handleStartOver}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </section>
          </div>

          <div className="checkout__history">
            <TransactionHistory />
          </div>
        </main>

        <footer className="site-footer">
          <p>diyaa – a simulated payment gateway. No real money moves.</p>
        </footer>
      </div>
    </MotionConfig>
  );
}
