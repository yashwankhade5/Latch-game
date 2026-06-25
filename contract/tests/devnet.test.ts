import { describe, it, before } from "mocha";
import { expect } from "chai";
import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import { Contract } from "../target/types/contract";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  LAMPORTS_PER_SOL,
  Connection,
} from "@solana/web3.js";
import * as fs from "fs";
// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function airdrop(
  connection: Connection,
  pubkey: PublicKey,
  sol = 2
): Promise<void> {
  const sig = await connection.requestAirdrop(pubkey, sol * LAMPORTS_PER_SOL);
  await connection.confirmTransaction(sig, "confirmed");
}

async function confirm(connection: Connection, sig: string): Promise<void> {
  const { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash("confirmed");
  await connection.confirmTransaction(
    { signature: sig, blockhash, lastValidBlockHeight },
    "confirmed"
  );
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("Latch Contract - Devnet", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Contract as Program<Contract>;
  const connection = provider.connection;

  let deployer: Keypair;
  let admin: Keypair;
  let playerA: Keypair;
  let playerB: Keypair;

  // PDAs derived once after keypairs are generated
  let configPda: PublicKey;

  // ------------------------------------------------------------------
  // before: fund wallets
  // ------------------------------------------------------------------
  before( () =>{

   const deployerKeypair = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(fs.readFileSync(`${process.env.HOME}/.config/solana/id.json`, "utf-8")))
);
deployer = deployerKeypair
    const loadKeypair = (path: string) =>
  Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(fs.readFileSync(path, "utf-8")))
  );

admin   = loadKeypair("tests/keys/admin.json");
playerA = loadKeypair("tests/keys/playerA.json");
playerB = loadKeypair("tests/keys/playerB.json");

    console.log("deployer:", deployer.publicKey.toString());
    console.log("admin   :", admin.publicKey.toString());
    console.log("playerA :", playerA.publicKey.toString());
    console.log("playerB :", playerB.publicKey.toString());

   

    [configPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("config"), deployer.publicKey.toBuffer()],
      program.programId
    );
  });

  // ------------------------------------------------------------------
  // 1. Initialize config
  // ------------------------------------------------------------------
  // describe("initialize", () => {
  //   it("initializes config account", async function () {
      

  //     const sig = await program.methods
  //       .initialize(admin.publicKey)
  //       .accounts({
  //       //   config: configPda,
  //         deployer: deployer.publicKey,
  //       //   systemProgram: SystemProgram.programId,
  //       })
  //       .signers([deployer])
  //       .rpc({ commitment: "confirmed" });

  //     await confirm(connection, sig);
  //     console.log("initialize tx:", sig);

  //     const cfg = await program.account.config.fetch(configPda, "confirmed");
  //     expect(cfg.admin.toString()).to.equal(admin.publicKey.toString());
  //   });
  // });

  // ------------------------------------------------------------------
  // 2. create → join → settle (happy path)
  // ------------------------------------------------------------------
  describe("Happy path: create → join → settle", () => {
    const battleId = Buffer.from([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
    ]);

    let battleStatePda: PublicKey;
    let vaultPda: PublicKey;

    before(() => {
      [battleStatePda] = PublicKey.findProgramAddressSync(
        [Buffer.from("battle_state"), battleId],
        program.programId
      );
      [vaultPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("vault"), battleId],
        program.programId
      );
    });

    it("creates battle and transfers wager", async function () {
    

      const sig = await program.methods
        .createBattle(
          [...battleId],
          Number(0),
          new BN(LAMPORTS_PER_SOL),
          new BN(Math.floor(Date.now() / 1000) + 3600) // 1 h from now — NOT expired
        )
        .accounts({ playerA: playerA.publicKey })
        .signers([playerA])
        .rpc({ commitment: "confirmed",skipPreflight:true });

      await confirm(connection, sig);
      console.log("create_battle tx:", sig);

      const vaultBalance = await connection.getBalance(vaultPda, "confirmed");
      expect(vaultBalance).to.equal(LAMPORTS_PER_SOL);
    });

    it("player B joins and vault holds 2 SOL", async function () {
      this.timeout(60_000);

      const sig = await program.methods
        .joinBattle([...battleId])
        .accounts({ playerB: playerB.publicKey })
        .signers([playerB])
        .rpc({ commitment: "confirmed" ,skipPreflight:true});

      await confirm(connection, sig);
      console.log("join_battle tx:", sig);

      const vaultBalance = await connection.getBalance(vaultPda, "confirmed");
      expect(vaultBalance).to.equal(2 * LAMPORTS_PER_SOL);
    });

    it("admin settles and winner (playerB) receives funds", async function () {
      this.timeout(60_000);

      const sig = await program.methods
        .settleBattle([...battleId])
        .accounts({
          config:      configPda,
          admin:       admin.publicKey,
        //   battleState: battleStatePda,
          winner:      playerB.publicKey,
        //   vault:       vaultPda,
        //   systemProgram: SystemProgram.programId,
        })
        .signers([admin])
        .rpc({ commitment: "confirmed" ,skipPreflight:true});

      await confirm(connection, sig);
      console.log("settle_battle tx:", sig);

      const vaultBalance = await connection.getBalance(vaultPda, "confirmed");
      expect(vaultBalance).to.equal(0);
    });
  });

  // ------------------------------------------------------------------
  // 3. Claim timeout — two players joined
  // ------------------------------------------------------------------
  describe("Claim Timeout when two players are joined", () => {
    const battleId = Buffer.from([
      5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
    ]);

    let battleStatePda: PublicKey;
    let vaultPda: PublicKey;

    before(() => {
      [battleStatePda] = PublicKey.findProgramAddressSync(
        [Buffer.from("battle_state"), battleId],
        program.programId
      );
      [vaultPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("vault"), battleId],
        program.programId
      );
    });

    it("create battle (already expired)", async function () {
      this.timeout(60_000);

      // expires_at = now → immediately expired on devnet (clock ≈ real time)
      const sig = await program.methods
        .createBattle(
          [...battleId],
          Number(0),
          new BN(LAMPORTS_PER_SOL),
          new BN(Math.floor(Date.now() / 1000)+20)
        )
        .accounts({ playerA: playerA.publicKey })
        .signers([playerA])
        .rpc({ commitment: "confirmed" ,skipPreflight:true});

      await confirm(connection, sig);
      console.log("timeout-2p create_battle tx:", sig);
    });

    it("player B joins", async function () {
      this.timeout(60_000);

      const sig = await program.methods
        .joinBattle([...battleId])
        .accounts({ playerB: playerB.publicKey })
        .signers([playerB])
        .rpc({ commitment: "confirmed",skipPreflight:true });

      await confirm(connection, sig);
      console.log("timeout-2p join_battle tx:", sig);
    });

  it("playerA claims timeout (both players refunded)", async function () {
  this.timeout(60_000);

  await sleep(15000);

  const sig = await program.methods
    .claimTimeout([...battleId])
    .accounts({
      claimant: playerA.publicKey,
      playerA:playerA.publicKey,
      playerB: playerB.publicKey,
    })
    .signers([playerA])
    .rpc({commitment:"confirmed",skipPreflight:true});

  await confirm(connection, sig);

  const vaultBalance =
    await connection.getBalance(vaultPda,"confirmed");

  expect(vaultBalance).to.equal(0);
});

  // ------------------------------------------------------------------
  // 4. Claim timeout — only playerA joined (no opponent)
  // ------------------------------------------------------------------
  describe("Claim Timeout when one player is joined", () => {
    const battleId = Buffer.from([
      6, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
    ]);

    let battleStatePda: PublicKey;
    let vaultPda: PublicKey;

    before(() => {
      [battleStatePda] = PublicKey.findProgramAddressSync(
        [Buffer.from("battle_state"), battleId],
        program.programId
      );
      [vaultPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("vault"), battleId],
        program.programId
      );
    });

    it("create battle (already expired)", async function () {
      this.timeout(60_000);

      const sig = await program.methods
        .createBattle(
          [...battleId],
          Number(0),
          new BN(LAMPORTS_PER_SOL),
          new BN(Math.floor(Date.now() / 1000)+10)
        )
        .accounts({ playerA: playerA.publicKey })
        .signers([playerA])
        .rpc({ commitment: "confirmed",skipPreflight:true });

      async function confirm(connection: Connection, sig: string) {
  await connection.confirmTransaction(
    sig,
    "confirmed"
  );
}
      console.log("timeout-1p create_battle tx:", sig);
    });

    it("playerA claims timeout solo (full wager refunded)", async function () {
      this.timeout(60_000);

      await sleep(15000);

      const balanceBefore = await connection.getBalance(playerA.publicKey, "confirmed");

      const sig = await program.methods
        .claimTimeout([...battleId])
        .accounts({
          claimant: playerA.publicKey,
          playerA:playerA.publicKey,
          playerB:  null,           // no opponent joined
        })
        .signers([playerA])
        .rpc({ commitment: "confirmed",skipPreflight:true });

      await confirm(connection, sig);
      console.log("timeout-1p claim_timeout tx:", sig);

      const vaultBalance = await connection.getBalance(vaultPda, "confirmed");
      expect(vaultBalance).to.equal(0);

      const balanceAfter = await connection.getBalance(playerA.publicKey, "confirmed");
      // playerA recovers wager minus tx fees — should be net positive vs before
      expect(balanceAfter).to.be.greaterThan(balanceBefore);
    });
  });
})});