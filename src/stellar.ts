import {
  Address,
  BASE_FEE,
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
} from '@stellar/stellar-sdk';
import { requestAccess, signTransaction } from '@stellar/freighter-api';

export const NETWORK_PASSPHRASE = Networks.TESTNET;
export const STROOPS_PER_XLM = 10_000_000n;

type AccessResult = string | { address?: string; publicKey?: string; error?: string };
type SignResult = string | { signedTxXdr?: string; error?: string };

export type TipInput = {
  contractId: string;
  tokenContractId: string;
  rpcUrl: string;
  amount: string;
  message: string;
};

export type SubmittedTip = {
  hash: string;
  donor: string;
};

export function isConfigured(value: string) {
  return Boolean(value && !value.includes('XXXXXXXXXXXXXXXX'));
}

export function toStroops(amount: string) {
  const normalized = amount.trim();

  if (!/^\d+(\.\d{1,7})?$/.test(normalized)) {
    throw new Error('Enter a valid amount with up to 7 decimal places.');
  }

  const [whole, fraction = ''] = normalized.split('.');
  const stroops = BigInt(whole) * STROOPS_PER_XLM + BigInt(fraction.padEnd(7, '0'));

  if (stroops <= 0n) {
    throw new Error('Tip amount must be greater than zero.');
  }

  return stroops;
}

export async function connectFreighter() {
  const access = (await requestAccess()) as AccessResult;

  if (typeof access === 'string') {
    return access;
  }

  if (access.error) {
    throw new Error(access.error);
  }

  const address = access.address ?? access.publicKey;

  if (!address) {
    throw new Error('Freighter did not return a wallet address.');
  }

  return address;
}

export async function submitTip({
  contractId,
  tokenContractId,
  rpcUrl,
  amount,
  message,
}: TipInput): Promise<SubmittedTip> {
  if (!isConfigured(contractId) || !isConfigured(tokenContractId)) {
    throw new Error('Set VITE_TIP_JAR_CONTRACT_ID and VITE_TIP_TOKEN_CONTRACT_ID before tipping.');
  }

  const donor = await connectFreighter();
  const server = new rpc.Server(rpcUrl, { allowHttp: rpcUrl.startsWith('http://') });
  const account = await server.getAccount(donor);
  const contract = new Contract(contractId);
  const stroops = toStroops(amount);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        'tip',
        new Address(donor).toScVal(),
        new Address(tokenContractId).toScVal(),
        nativeToScVal(stroops, { type: 'i128' }),
        nativeToScVal(message.trim() || 'Thank you', { type: 'string' }),
      ),
    )
    .setTimeout(60)
    .build();

  const prepared = await server.prepareTransaction(tx);
  const signed = (await signTransaction(prepared.toXDR(), {
    networkPassphrase: NETWORK_PASSPHRASE,
    address: donor,
  })) as SignResult;

  const signedXdr = typeof signed === 'string' ? signed : signed.signedTxXdr;

  if (!signedXdr) {
    throw new Error(typeof signed === 'string' ? 'Signing failed.' : signed.error ?? 'Signing failed.');
  }

  const signedTx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
  const sendResult = await server.sendTransaction(signedTx);

  if (sendResult.status === 'ERROR') {
    throw new Error(`RPC rejected transaction: ${sendResult.errorResult?.result().switch().name ?? 'unknown error'}`);
  }

  await waitForTransaction(server, sendResult.hash);

  return {
    hash: sendResult.hash,
    donor,
  };
}

async function waitForTransaction(server: rpc.Server, hash: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const tx = await server.getTransaction(hash);

    if (tx.status === 'SUCCESS') {
      return;
    }

    if (tx.status === 'FAILED') {
      throw new Error('Transaction failed on Stellar testnet.');
    }

    await new Promise((resolve) => setTimeout(resolve, 1200));
  }

  throw new Error('Timed out waiting for transaction confirmation.');
}
