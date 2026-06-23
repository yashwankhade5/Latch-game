import { describe, it, before } from "mocha";
import { expect } from "chai";
import {
  address,
  generateKeyPairSigner,
  getProgramDerivedAddress,
  getAddressEncoder,
  createTransactionMessage,
  setTransactionMessageFeePayer,
  appendTransactionMessageInstruction,
  signTransactionMessageWithSigners,
  pipe,
} from "@solana/kit";
import type {
  IAccountMeta,
  IAccountSignerMeta,
  IInstruction,
  KeyPairSigner,
} from "@solana/kit";
import { LiteSVM } from "litesvm";
import * as fs from "fs";
import * as path from "path";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const LAMPORTS_PER_SOL = 1_000_000_000n;
const SYSTEM_PROGRAM = "11111111111111111111111111111111";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Account role flags (v2):
 *  0 = readonly non-signer
 *  1 = writable non-signer
 *  2 = readonly signer
 *  3 = writable signer
 */
function acctRole(isSigner: boolean, isWritable: boolean): 0 | 1 | 2 | 3 {
  if (isSigner && isWritable) return 3;
  if (isSigner) return 2;
  if (isWritable) return 1;
  return 0;
}

type KeySpec =
  | { pubkey: string; isSigner: false; isWritable: boolean }
  | { signer: KeyPairSigner; isWritable: boolean };

/**
 * Build a v2 IInstruction.
 * Pass `{ signer: KeyPairSigner, isWritable }` for accounts that need to sign —
 * the signer is embedded in the account meta so that
 * signTransactionMessageWithSigners can discover it automatically.
 */
function buildIx(
  programAddr: string,
  keys: KeySpec[],
  data: Buffer
): IInstruction {
  const accounts: (IAccountMeta | IAccountSignerMeta)[] = keys.map((k) => {
    if ("signer" in k) {
      return {
        address: k.signer.address,
        role: acctRole(true, k.isWritable),
        signer: k.signer,
      } as IAccountSignerMeta;
    }
    return {
      address: address(k.pubkey),
      role: acctRole(false, k.isWritable),
    } as IAccountMeta;
  });
  return {
    programAddress: address(programAddr),
    accounts,
    data: new Uint8Array(data),
  };
}

async function sendTx(svm: LiteSVM, ix: IInstruction, payer: KeyPairSigner) {
  const blockhash = svm.latestBlockhash();
  const msg = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(payer.address, m),
    (m) => ({
      ...m,
      lifetimeConstraint: { blockhash, lastValidBlockHeight: 9_999_999n },
    }),
    (m) => appendTransactionMessageInstruction(ix, m)
  );
  // signTransactionMessageWithSigners walks the instruction accounts and
  // finds every IAccountSignerMeta automatically — no explicit signer list needed.
  const signed = await signTransactionMessageWithSigners(msg);
  const result = svm.sendTransaction(signed as any);
  if ("err" in (result as any)) {
    const failed = result as any;
    const errVal = failed.err ? failed.err() : "unknown";
    const logs: string[] = failed.meta ? failed.meta().logs() : [];
    throw new Error(
      `Transaction failed: ${JSON.stringify(errVal)}\nLogs:\n${logs.join("\n")}`
    );
  }
  return result;
}


// ---------------------------------------------------------------------------
// Test Suite
// ---------------------------------------------------------------------------

describe("Latch Contract - LiteSVM", () => {
  let svm: LiteSVM;
  let PROGRAM_ID: string;

  let deployer: KeyPairSigner;
  let admin: KeyPairSigner;
  let playerA: KeyPairSigner;
  let playerB: KeyPairSigner;

  before(async () => {
    // Use the declared program ID from Anchor.toml / declare_id!
    PROGRAM_ID = "4FJan3Nun52hmTp1JGFcLMZ3LHmp9pNDehWW91GKnsvD";

    svm = new LiteSVM();
    deployer = await generateKeyPairSigner();
    admin = await generateKeyPairSigner();
    playerA = await generateKeyPairSigner();
    playerB = await generateKeyPairSigner();

    svm.airdrop(deployer.address, 10n * LAMPORTS_PER_SOL);
    svm.airdrop(playerA.address, 10n * LAMPORTS_PER_SOL);
    svm.airdrop(playerB.address, 10n * LAMPORTS_PER_SOL);
    svm.airdrop(admin.address, 10n * LAMPORTS_PER_SOL);

    const programBytes = fs.readFileSync(
      path.join(__dirname, "../target/deploy/contract.so")
    );
    svm.addProgram(address(PROGRAM_ID), programBytes);

    console.log("PROGRAM_ID:", PROGRAM_ID);
  });

  // -------------------------------------------------------------------------
  // initialize
  // -------------------------------------------------------------------------
  describe("initialize", () => {
    it("initializes config account", async () => {
      const enc = getAddressEncoder();

      const [configPda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [
          new TextEncoder().encode("config"),
          enc.encode(deployer.address),
        ],
      });

      // Anchor discriminator: [175, 175, 109, 31, 13, 152, 155, 237]
      const data = Buffer.alloc(8 + 32);
      data.set([175, 175, 109, 31, 13, 152, 155, 237], 0);
      Buffer.from(enc.encode(admin.address)).copy(data, 8);

      const ix = buildIx(
        PROGRAM_ID,
        [
          { pubkey: configPda, isSigner: false, isWritable: true },
          { signer: deployer, isWritable: true },
          { pubkey: SYSTEM_PROGRAM, isSigner: false, isWritable: false },
        ],
        data
      );

      await sendTx(svm, ix, deployer);

      const cfg = svm.getAccount(configPda);
      console.log("CONFIG ACCOUNT:", cfg);
      expect(cfg).to.not.be.null;
    });
  });

  // -------------------------------------------------------------------------
  // create_battle
  // -------------------------------------------------------------------------
  describe("create_battle", () => {
    it("creates battle and transfers wager", async () => {
      const battleId = Buffer.from([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
      ]);

      const [battleStatePda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("battle_state"), battleId],
      });
      const [vaultPda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("vault"), battleId],
      });

      console.log("BTSPDA:", battleStatePda);

      // Anchor discriminator for create_battle: [2, 249, 54, 216, 42, 99, 187, 102]
      const data = Buffer.alloc(41);
      data.set([2, 249, 54, 216, 42, 99, 187, 102], 0);
      battleId.copy(data, 8);
      data.writeUInt8(0, 24);                                               // game_type
      data.writeBigUInt64LE(LAMPORTS_PER_SOL, 25);                         // wager
      data.writeBigInt64LE(BigInt(Math.floor(Date.now() / 1000) + 3600), 33); // expiry

      const ix = buildIx(
        PROGRAM_ID,
        [
          { signer: playerA, isWritable: true },
          { pubkey: battleStatePda, isSigner: false, isWritable: true },
          { pubkey: vaultPda, isSigner: false, isWritable: true },
          { pubkey: SYSTEM_PROGRAM, isSigner: false, isWritable: false },
        ],
        data
      );

      await sendTx(svm, ix, playerA);

      const battleAccount = svm.getAccount(battleStatePda);
      expect(battleAccount).to.not.be.null;

      const vaultBalance = svm.getBalance(vaultPda);
      expect(vaultBalance).to.equal(LAMPORTS_PER_SOL);
    });
  });

  // -------------------------------------------------------------------------
  // join_battle
  // -------------------------------------------------------------------------
  describe("Join Battle", () => {
    it("player b join battle", async () => {
      const battleId = Buffer.from([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
      ]);

      const [battleStatePda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("battle_state"), battleId],
      });
      const [vaultPda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("vault"), battleId],
      });

      // Anchor discriminator for join_battle: [126, 0, 69, 130, 127, 145, 54, 100]
      const data = Buffer.alloc(24);
      data.set([126, 0, 69, 130, 127, 145, 54, 100], 0);
      battleId.copy(data, 8);

      const ix = buildIx(
        PROGRAM_ID,
        [
          { signer: playerB, isWritable: true },
          { pubkey: battleStatePda, isSigner: false, isWritable: true },
          { pubkey: vaultPda, isSigner: false, isWritable: true },
          { pubkey: SYSTEM_PROGRAM, isSigner: false, isWritable: false },
        ],
        data
      );

      await sendTx(svm, ix, playerB);

      const vaultBalance = svm.getBalance(vaultPda);
      expect(vaultBalance).to.equal(2n * LAMPORTS_PER_SOL);
    });
  });

  // -------------------------------------------------------------------------
  // settle_battle
  // -------------------------------------------------------------------------
  describe("Settle Battle", () => {
    it("settle reward", async () => {
      const enc = getAddressEncoder();
      const battleId = Buffer.from([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
      ]);

      const [configPda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [
          new TextEncoder().encode("config"),
          enc.encode(deployer.address),
        ],
      });
      const [battleStatePda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("battle_state"), battleId],
      });
      const [vaultPda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("vault"), battleId],
      });

      // Anchor discriminator for settle: [4, 146, 32, 157, 82, 216, 214, 28]
      const data = Buffer.alloc(24);
      data.set([4, 146, 32, 157, 82, 216, 214, 28], 0);
      battleId.copy(data, 8);

      const ix = buildIx(
        PROGRAM_ID,
        [
          { pubkey: configPda, isSigner: false, isWritable: false },
          { signer: admin, isWritable: true },
          { pubkey: battleStatePda, isSigner: false, isWritable: true },
          { pubkey: playerB.address, isSigner: false, isWritable: true },
          { pubkey: vaultPda, isSigner: false, isWritable: true },
          { pubkey: SYSTEM_PROGRAM, isSigner: false, isWritable: false },
        ],
        data
      );

      await sendTx(svm, ix, admin);

      const vaultBalance = svm.getBalance(vaultPda);
      const winner = svm.getBalance(playerB.address);

      // null means the account no longer exists (0 lamports / closed)
      expect(vaultBalance === null || vaultBalance === 0n).to.be.true;
      expect(winner).to.equal(10_999_995_000n);
    });
  });

  // -------------------------------------------------------------------------
  // claim_timeout
  // -------------------------------------------------------------------------
  describe("Claim Timeout", () => {
    it("Claim timeout", async () => {
      // Use a different battle ID so this test is independent
      const battleId = Buffer.from([
        5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
      ]);

      const [battleStatePda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("battle_state"), battleId],
      });
      const [vaultPda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("vault"), battleId],
      });

      // create_battle with expiry already in the past
      const createData = Buffer.alloc(41);
      createData.set([2, 249, 54, 216, 42, 99, 187, 102], 0);
      battleId.copy(createData, 8);
      createData.writeUInt8(0, 24);
      createData.writeBigUInt64LE(LAMPORTS_PER_SOL, 25);
      createData.writeBigInt64LE(
        BigInt(Math.floor(Date.now() / 1000) - 1),
        33
      );

      const createIx = buildIx(
        PROGRAM_ID,
        [
          { signer: playerA, isWritable: true },
          { pubkey: battleStatePda, isSigner: false, isWritable: true },
          { pubkey: vaultPda, isSigner: false, isWritable: true },
          { pubkey: SYSTEM_PROGRAM, isSigner: false, isWritable: false },
        ],
        createData
      );

      await sendTx(svm, createIx, playerA);

      // Mutate the unixTimestamp directly — Clock is a class, cannot be spread
      const clock = svm.getClock();
      clock.unixTimestamp = BigInt(Math.floor(Date.now() / 1000) + 7200);
      svm.setClock(clock);

      // Anchor discriminator for claim_timeout: [130, 234, 45, 53, 120, 90, 86, 178]
      const timeoutData = Buffer.alloc(24);
      timeoutData.set([130, 234, 45, 53, 120, 90, 86, 178], 0);
      battleId.copy(timeoutData, 8);

      const timeoutIx = buildIx(
        PROGRAM_ID,
        [
          { signer: playerA, isWritable: true },
          { pubkey: battleStatePda, isSigner: false, isWritable: true },
          { pubkey: playerA.address, isSigner: false, isWritable: true }, // player_a
          { pubkey: playerA.address, isSigner: false, isWritable: true }, // player_b (optional, can be dummy)
          { pubkey: vaultPda, isSigner: false, isWritable: true },
          { pubkey: SYSTEM_PROGRAM, isSigner: false, isWritable: false },
        ],
        timeoutData
      );

      await sendTx(svm, timeoutIx, playerA);
    });
  });
});
