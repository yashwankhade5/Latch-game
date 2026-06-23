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

const LAMPORTS_PER_SOL = 1_000_000_000n;
const SYSTEM_PROGRAM = "11111111111111111111111111111111";

function acctRole(isSigner: boolean, isWritable: boolean): 0 | 1 | 2 | 3 {
  if (isSigner && isWritable) return 3;
  if (isSigner) return 2;
  if (isWritable) return 1;
  return 0;
}

type KeySpec =
  | { pubkey: string; isSigner: false; isWritable: boolean }
  | { signer: KeyPairSigner; isWritable: boolean };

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

describe("Latch Contract - Ephemeral Rollups", () => {
  let svm: LiteSVM;
  let PROGRAM_ID: string;

  let deployer: KeyPairSigner;
  let admin: KeyPairSigner;
  let playerA: KeyPairSigner;
  let playerB: KeyPairSigner;

  before(async () => {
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

  describe("Ephemeral Rollups Flow", () => {
    const battleId = Buffer.from([
      10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160,
    ]);

    it("1. Initialize config", async () => {
      const enc = getAddressEncoder();
      const [configPda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [
          new TextEncoder().encode("config"),
          enc.encode(deployer.address),
        ],
      });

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
      expect(svm.getAccount(configPda)).to.not.be.null;
    });

    it("2. Create battle (on-chain)", async () => {
      const [battleStatePda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("battle_state"), battleId],
      });
      const [vaultPda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("vault"), battleId],
      });

      const data = Buffer.alloc(41);
      data.set([2, 249, 54, 216, 42, 99, 187, 102], 0);
      battleId.copy(data, 8);
      data.writeUInt8(0, 24);
      data.writeBigUInt64LE(LAMPORTS_PER_SOL, 25);
      data.writeBigInt64LE(
        BigInt(Math.floor(Date.now() / 1000) + 3600),
        33
      );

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
      expect(svm.getAccount(battleStatePda)).to.not.be.null;
      expect(svm.getBalance(vaultPda)).to.equal(LAMPORTS_PER_SOL);
    });

    it("3. Join battle (on-chain)", async () => {
      const [battleStatePda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("battle_state"), battleId],
      });
      const [vaultPda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("vault"), battleId],
      });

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
      expect(svm.getBalance(vaultPda)).to.equal(2n * LAMPORTS_PER_SOL);
    });

    it("4. Create ephemeral state", async () => {
      const enc = getAddressEncoder();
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
      const [erStatePda] = await getProgramDerivedAddress({
        programAddress: address(PROGRAM_ID),
        seeds: [new TextEncoder().encode("er_state"), battleId],
      });

      // TODO: Get discriminator for create_er_state
      const data = Buffer.alloc(8 + 16 + 2 + 2 + 2 + 2);
      // data.set([DISCRIMINATOR], 0);
      battleId.copy(data, 8);
      data.writeInt16LE(100, 24); // player_a_x
      data.writeInt16LE(100, 26); // player_a_y
      data.writeInt16LE(300, 28); // player_b_x
      data.writeInt16LE(100, 30); // player_b_y

      // This test needs the actual discriminator - skipping for now
      console.log("Ephemeral state creation requires discriminator");
    });

    it("5. Delegate to ephemeral cluster", async () => {
      // Delegation requires Magic Block validator setup
      // This would delegate the er_state account to ephemeral cluster
      console.log("Delegation requires Magic Block infrastructure");
    });

    it("6. Settle battle (read from ephemeral)", async () => {
      const enc = getAddressEncoder();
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
      expect(vaultBalance === null || vaultBalance === 0n).to.be.true;
    });
  });
});
