import { describe, it, before } from "mocha";
import { expect } from "chai";
import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Contract } from "../target/types/contract";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import { LiteSVM } from "litesvm";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

// const __filename = fileURLToPath(import.meta.url)
// const __dirname = path.dirname(__filename);

describe("Latch Contract - LiteSVM", () => {

  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Contract as Program<Contract>;
  // const connection = provider.connection;

  const PROGRAM_ID = program.programId

  // const PROGRAM_ID = new PublicKey(
  //   "o9Lk74U8rkWA9WBn8mfQWyCEzg7M5PA217dKVRm8NZk",
  // );
  let svm: LiteSVM;
  let deployer: Keypair;
  let admin: Keypair;
  let playerA: Keypair;
  let playerB: Keypair;

  before(() => {
    svm = new LiteSVM();
    deployer = Keypair.generate();
    admin = Keypair.generate();
    playerA = Keypair.generate();
    playerB = Keypair.generate();

    svm.airdrop(deployer.publicKey, BigInt(10 * LAMPORTS_PER_SOL));
    svm.airdrop(playerA.publicKey, BigInt(10 * LAMPORTS_PER_SOL));
    svm.airdrop(playerB.publicKey, BigInt(10 * LAMPORTS_PER_SOL));
    svm.airdrop(admin.publicKey, BigInt(10 * LAMPORTS_PER_SOL));

    const programBytes = fs.readFileSync(
      path.join(__dirname, "../target/deploy/contract.so"),
    );
    svm.addProgram(PROGRAM_ID, programBytes);
  });

  describe("initialize", () => {
    it("initializes config account", () => {
      const [configPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("config"), deployer.publicKey.toBuffer()],
        PROGRAM_ID,
      );

      const data = Buffer.alloc(8 + 32);
      data.set([
        175,
        175,
        109,
        31,
        13,
        152,
        155,
        237
      ], 0);
      admin.publicKey.toBuffer().copy(data, 8);

      const ix = new TransactionInstruction({
        keys: [
          { pubkey: configPda, isSigner: false, isWritable: true },
          { pubkey: deployer.publicKey, isSigner: true, isWritable: true },
          {
            pubkey: SystemProgram.programId,
            isSigner: false,
            isWritable: false,
          },
        ],
        programId: PROGRAM_ID,
        data,
      });

      const tx = new Transaction().add(ix);
      tx.recentBlockhash = svm.latestBlockhash();
      tx.sign(deployer);

      
const result = svm.sendTransaction(tx);

console.log(result);

if ("err" in result) {
  throw new Error(JSON.stringify(result.err));
}
const cfg = svm.getAccount(configPda);

console.log("CONFIG ACCOUNT:", cfg);


    });
  });

  describe("create_battle", () => {
    it("creates battle and transfers wager", () => {
      const battleId = Buffer.from([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
      ]);
      const [battleStatePda] = PublicKey.findProgramAddressSync(
        [Buffer.from("battle_state"), battleId],
        PROGRAM_ID,
      );
      const [vaultPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("vault"), battleId],
        PROGRAM_ID,
      );

      const data = Buffer.alloc(41);
      data.set([2, 249, 54, 216, 42, 99, 187, 102], 0);
      battleId.copy(data, 8);
      data.writeUInt8(0, 24);
      data.writeBigUInt64LE(BigInt(LAMPORTS_PER_SOL), 25);
      data.writeBigInt64LE(BigInt(Math.floor(Date.now() / 1000) + 3600), 33);

      console.log("BTSPDA:",battleStatePda.toString())
      const ix = new TransactionInstruction({
        keys: [
          { pubkey: playerA.publicKey, isSigner: true, isWritable: true },
          { pubkey: battleStatePda, isSigner: false, isWritable: true },
          { pubkey: vaultPda, isSigner: false, isWritable: true },
          {
            pubkey: SystemProgram.programId,
            isSigner: false,
            isWritable: false,
          },
        ],
        programId: PROGRAM_ID,
        data,
      });

      const tx = new Transaction().add(ix);
      tx.recentBlockhash = svm.latestBlockhash();
      tx.sign(playerA);

      svm.sendTransaction(tx);

      const battleAccount = svm.getAccount(battleStatePda);
      expect(battleAccount).to.not.be.null;

      const vaultBalance = svm.getBalance(vaultPda);
      expect(Number(vaultBalance)).to.equal(LAMPORTS_PER_SOL);
    });
  });
  describe("Join Battle", () => {
    it("player b join battle", async () => {

      const battleId = Buffer.from([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
      ]);
      const [battleStatePda] = PublicKey.findProgramAddressSync(
        [Buffer.from("battle_state"), battleId],
        PROGRAM_ID,
      );
      const [vaultPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("vault"), battleId],
        PROGRAM_ID,
      );

      const data = Buffer.alloc(24);
      data.set([126, 0, 69, 130, 127, 145, 54, 100], 0);
      battleId.copy(data, 8);


      const ix = new TransactionInstruction({
        keys: [
          { pubkey: playerB.publicKey, isSigner: true, isWritable: true },
          { pubkey: battleStatePda, isSigner: false, isWritable: true },
          { pubkey: vaultPda, isSigner: false, isWritable: true },
          {
            pubkey: SystemProgram.programId,
            isSigner: false,
            isWritable: false,
          },
        ],
        programId: PROGRAM_ID,
        data,
      });

      const tx = new Transaction().add(ix);
      tx.recentBlockhash = svm.latestBlockhash();
      tx.sign(playerB);

      let res =svm.sendTransaction(tx);

      const vaultBalance = svm.getBalance(vaultPda)

      expect(Number(vaultBalance)).to.equal(2 * LAMPORTS_PER_SOL);


    });
  });
  describe("Settle Battle", () => {
    it("settle reward", async () => {
      const battleId = Buffer.from([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
      ]);
      const [battleStatePda] = PublicKey.findProgramAddressSync(
        [Buffer.from("battle_state"), battleId],
        PROGRAM_ID,
      );
      const [vaultPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("vault"), battleId],
        PROGRAM_ID,
      );

      const data = Buffer.alloc(24);
      data.set([
        4,
        146,
        32,
        157,
        82,
        216,
        214,
        28
      ], 0);
      battleId.copy(data, 8);

   const [configPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("config"), deployer.publicKey.toBuffer()],
        PROGRAM_ID,
      );
    
      const ix = new TransactionInstruction({
        keys: [
          
          { pubkey: configPda, isSigner: false, isWritable: false },
          { pubkey: admin.publicKey, isSigner: true, isWritable: true },
          { pubkey: battleStatePda, isSigner: false, isWritable: true },
          { pubkey: playerB.publicKey, isSigner: false, isWritable: true },
          { pubkey: vaultPda, isSigner: false, isWritable: true },
          {
            pubkey: SystemProgram.programId,
            isSigner: false,
            isWritable: false,
          },
        ],
        programId: PROGRAM_ID,
        data,
      });

      const tx = new Transaction().add(ix);
      tx.recentBlockhash = svm.latestBlockhash();
      tx.sign(admin);

      let res =svm.sendTransaction(tx);

      const vaultBalance = svm.getBalance(vaultPda)
      const winner = svm.getBalance(playerB.publicKey)


      expect(Number(vaultBalance)).to.equal(0);
      expect(Number(winner)).to.equal(10999995000);



    });
  });
  describe("Claim Timeout", () => {
    it("Cliam timeout", async () => {
     
 const battleId = Buffer.from([
        5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
      ]);
      const [battleStatePda] = PublicKey.findProgramAddressSync(
        [Buffer.from("battle_state"), battleId],
        PROGRAM_ID,
      );
      const [vaultPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("vault"), battleId],
        PROGRAM_ID,
      );

      const data = Buffer.alloc(41);
      data.set([2, 249, 54, 216, 42, 99, 187, 102], 0);
      battleId.copy(data, 8);
      data.writeUInt8(0, 24);
      data.writeBigUInt64LE(BigInt(LAMPORTS_PER_SOL), 25);
      data.writeBigInt64LE(BigInt(Math.floor(Date.now() / 1000) + 3600), 33);

      const ix = new TransactionInstruction({
        keys: [
          { pubkey: playerA.publicKey, isSigner: true, isWritable: true },
          { pubkey: battleStatePda, isSigner: false, isWritable: true },
          { pubkey: vaultPda, isSigner: false, isWritable: true },
          {
            pubkey: SystemProgram.programId,
            isSigner: false,
            isWritable: false,
          },
        ],
        programId: PROGRAM_ID,
        data,
      });

      const tx = new Transaction().add(ix);
      tx.recentBlockhash = svm.latestBlockhash();
      tx.sign(playerA);
      const result = svm.sendTransaction(tx);

console.log(result);

if ("err" in result) {
  throw new Error(JSON.stringify(result.err));
}
const BTSpda = svm.getAccount(battleStatePda);


      svm.expireBlockhash

//-----------------------join battle tx ------------------------------------------------//
const data1 = Buffer.alloc(24);
      data1.set([
        130,
        234,
        45,
        53,
        120,
        90,
        86,
        178
      ], 0);
      battleId.copy(data1, 8);
       const timeout_ix = new TransactionInstruction({
        keys: [
          
          { pubkey: playerA.publicKey, isSigner: true, isWritable: true },
          { pubkey: battleStatePda, isSigner: false, isWritable: true },
        
          { pubkey: vaultPda, isSigner: false, isWritable: true },
          {
            pubkey: SystemProgram.programId,
            isSigner: false,
            isWritable: false,
          },
        ],
        programId: PROGRAM_ID,
        data:data1,
      });

      const Cliam_timeout_tx = new Transaction().add(timeout_ix);
      Cliam_timeout_tx.recentBlockhash = svm.latestBlockhash();
      Cliam_timeout_tx.sign(playerA);

      let res =svm.sendTransaction(tx);


      console.log(res)
      if ("err" in res) {
  throw new Error(JSON.stringify(res.err));
}

    });
  });
});
