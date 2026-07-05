import { FormEvent, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Copy, ExternalLink, Gift, Loader2, Wallet } from 'lucide-react';
import { connectFreighter, isConfigured, submitTip } from './stellar';

const rpcUrl = import.meta.env.VITE_STELLAR_RPC_URL ?? 'https://soroban-testnet.stellar.org';
const contractId = import.meta.env.VITE_TIP_JAR_CONTRACT_ID ?? '';
const tokenContractId = import.meta.env.VITE_TIP_TOKEN_CONTRACT_ID ?? '';
const recipient = import.meta.env.VITE_RECIPIENT_ADDRESS ?? '';
const jarTitle = import.meta.env.VITE_JAR_TITLE ?? 'Open Source Tip Jar';
const jarMemo = import.meta.env.VITE_JAR_MEMO ?? 'Thanks for supporting this project on Stellar testnet.';

type Status = 'idle' | 'connecting' | 'submitting' | 'success' | 'error';

function App() {
  const [wallet, setWallet] = useState('');
  const [amount, setAmount] = useState('5');
  const [message, setMessage] = useState('Keep building on Stellar.');
  const [qrCode, setQrCode] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [notice, setNotice] = useState('');
  const [txHash, setTxHash] = useState('');

  const ready = isConfigured(contractId) && isConfigured(tokenContractId);
  const tipPayload = useMemo(
    () =>
      JSON.stringify({
        network: 'testnet',
        contract: contractId,
        method: 'tip',
        token: tokenContractId,
        recipient,
        title: jarTitle,
      }),
    [],
  );

  useEffect(() => {
    QRCode.toDataURL(tipPayload, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 288,
      color: {
        dark: '#12201a',
        light: '#fffaf0',
      },
    }).then(setQrCode);
  }, [tipPayload]);

  async function handleConnect() {
    setStatus('connecting');
    setNotice('');

    try {
      const address = await connectFreighter();
      setWallet(address);
      setStatus('idle');
    } catch (error) {
      setStatus('error');
      setNotice(error instanceof Error ? error.message : 'Unable to connect Freighter.');
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('submitting');
    setNotice('');
    setTxHash('');

    try {
      const result = await submitTip({ contractId, tokenContractId, rpcUrl, amount, message });
      setWallet(result.donor);
      setTxHash(result.hash);
      setStatus('success');
      setNotice('Tip confirmed on Stellar testnet.');
    } catch (error) {
      setStatus('error');
      setNotice(error instanceof Error ? error.message : 'Tip transaction failed.');
    }
  }

  async function copyAddress() {
    if (!recipient) return;
    await navigator.clipboard.writeText(recipient);
    setNotice('Recipient address copied.');
  }

  return (
    <main className="page-shell">
      <section className="donation-panel" aria-labelledby="jar-title">
        <div className="intro">
          <div className="network-pill">
            <span /> Stellar testnet
          </div>
          <h1 id="jar-title">{jarTitle}</h1>
          <p>{jarMemo}</p>
        </div>

        <div className="jar-grid">
          <section className="qr-card" aria-label="Tip jar QR code">
            <div className="qr-frame">{qrCode ? <img src={qrCode} alt="Tip jar QR code" /> : <Loader2 />}</div>
            <div className="recipient-row">
              <div>
                <span>Recipient</span>
                <strong>{recipient ? compactAddress(recipient) : 'Not configured'}</strong>
              </div>
              <button type="button" className="icon-button" onClick={copyAddress} aria-label="Copy recipient address">
                <Copy size={18} />
              </button>
            </div>
          </section>

          <form className="tip-form" onSubmit={handleSubmit}>
            <div className="form-heading">
              <Gift size={22} />
              <div>
                <span>Send a tip</span>
                <strong>Freighter signs the Soroban call</strong>
              </div>
            </div>

            <label>
              Amount
              <div className="amount-input">
                <input
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="5.0000000"
                  aria-label="Tip amount"
                />
                <span>XLM units</span>
              </div>
            </label>

            <label>
              Message
              <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={4} />
            </label>

            <div className="wallet-row">
              <button type="button" className="secondary-button" onClick={handleConnect} disabled={status === 'connecting'}>
                {status === 'connecting' ? <Loader2 className="spin" size={18} /> : <Wallet size={18} />}
                {wallet ? compactAddress(wallet) : 'Connect'}
              </button>
              <button className="primary-button" type="submit" disabled={!ready || status === 'submitting'}>
                {status === 'submitting' ? <Loader2 className="spin" size={18} /> : <Gift size={18} />}
                Tip now
              </button>
            </div>

            {!ready && <p className="alert">Contract and token ids must be set in `.env` before live tipping.</p>}
            {notice && (
              <p className={`notice ${status}`}>
                {status === 'success' && <CheckCircle2 size={18} />}
                {notice}
              </p>
            )}
            {txHash && (
              <a className="tx-link" href={`https://stellar.expert/explorer/testnet/tx/${txHash}`} target="_blank" rel="noreferrer">
                View transaction <ExternalLink size={16} />
              </a>
            )}
          </form>
        </div>
      </section>
    </main>
  );
}

function compactAddress(address: string) {
  if (address.length <= 16) return address;
  return `${address.slice(0, 6)}...${address.slice(-6)}`;
}

export default App;
