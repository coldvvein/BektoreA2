const { ethers } = require("hardhat");
const fs = require("fs");

const C = 11;
const P = 2;
const NAME = process.env.CONTRACT || "WorkshopBooking";

async function readState(contract, student) {
  return {
    creditsA: (await contract.credits(student.address)).toString(),
    seatsA: (await contract.seats(student.address)).toString(),
    totalBooked: (await contract.totalBooked()).toString(),
    availableSeats: (await contract.availableSeats()).toString(),
  };
}

async function record(step, tx, contract, student) {
  const receipt = await tx.wait();
  const events = receipt.logs
    .map((log) => contract.interface.parseLog(log))
    .filter((parsed) => parsed !== null)
    .map((parsed) => ({
      name: parsed.name,
      args: parsed.args.map((x) => x.toString()),
    }));
  return {
    step,
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    gasUsed: receipt.gasUsed.toString(),
    events,
    stateAfter: await readState(contract, student),
  };
}

async function main() {
  const [owner, studentA] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();

  const Factory = await ethers.getContractFactory(NAME);
  const contract = await Factory.deploy(C, P);
  const deployReceipt = await contract.deploymentTransaction().wait();
  await contract.waitForDeployment();

  const result = {
    contract: NAME,
    chainId: network.chainId.toString(),
    address: await contract.getAddress(),
    owner: await contract.owner(),
    constructorArgs: { C, P },
    deployment: {
      txHash: deployReceipt.hash,
      blockNumber: deployReceipt.blockNumber,
      gasUsed: deployReceipt.gasUsed.toString(),
    },
    stateBefore: await readState(contract, studentA),
    steps: [],
  };

  result.steps.push(
    await record(
      "owner grants 3 x P credits to A",
      await contract.connect(owner).grantCredits(studentA.address, 3 * P),
      contract,
      studentA
    )
  );
  result.steps.push(
    await record("A books 2 seats", await contract.connect(studentA).book(2), contract, studentA)
  );
  result.steps.push(
    await record("A cancels 1 seat", await contract.connect(studentA).cancel(1), contract, studentA)
  );

  const text = JSON.stringify(result, null, 2);
  console.log(text);
  fs.mkdirSync("evidence", { recursive: true });
  fs.writeFileSync(`evidence/deployment-trace-${NAME}.json`, text);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});