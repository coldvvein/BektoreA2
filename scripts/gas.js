const hre = require("hardhat");
const fs = require("fs");

const C = 11;
const P = 2;

async function measure(name) {
  const [owner, studentA] = await hre.ethers.getSigners();
  const factory = await hre.ethers.getContractFactory(name);
  const contract = await factory.deploy(C, P);
  const deployReceipt = await contract.deploymentTransaction().wait();

  const grantTx = await contract.grantCredits(studentA.address, 3 * P);
  await grantTx.wait();

  const bookTx = await contract.connect(studentA).book(1);
  const bookReceipt = await bookTx.wait();

  return {
    contract: name,
    deployGas: deployReceipt.gasUsed,
    firstBookGas: bookReceipt.gasUsed,
  };
}

function compare(base, imm) {
  const diff = imm - base;
  const pct = (Number(diff) / Number(base)) * 100;
  return { baseline: base.toString(), immutable: imm.toString(), diff: diff.toString(), percent: pct.toFixed(2) };
}

async function main() {
  const base = await measure("WorkshopBooking");
  const imm = await measure("WorkshopBookingImmutable");

  const result = {
    settings: { C, P, grantedCredits: 3 * P, call: "book(1) by student A, first booking", solidity: "0.8.28", optimizer: "200 runs", evm: "cancun" },
    deployment: compare(base.deployGas, imm.deployGas),
    firstBook: compare(base.firstBookGas, imm.firstBookGas),
  };

  console.log(JSON.stringify(result, null, 2));
  fs.writeFileSync("evidence/gas-comparison.json", JSON.stringify(result, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
