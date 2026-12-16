import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useState } from 'react';
import { BrandMark } from './components/BrandMark';
import { CardPreview } from './components/CardPreview';
import { PaymentForm } from './components/PaymentForm';
import { StatusScreen } from './components/StatusScreen';
import { TransactionHistory } from './components/TransactionHistory';
import { usePayment } from './hooks/usePayment';
import { usePaymentForm } from './hooks/usePaymentForm';
import { usePaymentStore } from './store/paymentStore';
import { stageTransition } from './utils/motion';

export default function App() {
  const status = usePaymentStore((state) => state.status);
  const attempt = usePaymentStore((state) => state.attempt);
  const { submitPayment, retryPayment, startOver } = usePayment();
  const form = usePaymentForm({ onSubmit: submitPayment });
  const [focusForm, setFocusForm] = useState(false);

  const handleStartOver = () => {
    form.reset();
    setFocusForm(true);
    startOver();
  };

  const handleEditDetails = () => {
    setFocusForm(true);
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
        <motion.header
          className="site-header"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <BrandMark />
          <div className="site-header__side">
            <span className="site-header__status">
              <span className="site-header__dot" aria-hidden="true" />
              Gateway online
            </span>
            <span className="site-header__badge">Demo environment</span>
          </div>
        </motion.header>

        <main className="checkout">
          <div className="checkout__preview">
            <CardPreview
              values={form.values}
              cardType={form.cardType}
              isProcessing={status === 'processing'}
            />
          </div>

          <section className="checkout__stage" aria-label="Payment">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={stageKey} className="stage-shell" {...stageTransition}>
                {status === 'idle' ? (
                  <PaymentForm form={form} autoFocusFirstField={focusForm} />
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

          <div className="checkout__history">
            <TransactionHistory />
          </div>
        </main>

        <footer className="site-footer">
          <p>Paylane – a simulated payment gateway. No real money moves.</p>
          <p>React · TypeScript · Zustand · Motion</p>
        </footer>
      </div>
    </MotionConfig>
  );
}
