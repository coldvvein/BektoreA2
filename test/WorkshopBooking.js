const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const NAME = process.env.CONTRACT || "WorkshopBooking";
const C = 11;
const P = 2;

async function deploy() {
  const [owner, studentA, studentB] = await ethers.getSigners();
  const Factory = await ethers.getContractFactory(NAME);
  const booking = await Factory.deploy(C, P);
  await booking.waitForDeployment();
  return { booking, owner, studentA, studentB };
}

async function readState(booking, student) {
  return [
    await booking.credits(student.address),
    await booking.seats(student.address),
    await booking.totalBooked(),
  ];
}

async function expectRevertKeepsState(booking, student, call, reason) {
  const before = await readState(booking, student);
  await expect(call()).to.be.revertedWith(reason);
  const after = await readState(booking, student);
  expect(after).to.deep.equal(before);
}

describe(`${NAME}: n = 37, C = 11, P = 2`, function () {
  describe("T1 constructor", function () {
    it("sets owner, capacity, price, zero bookings and full availability", async function () {
      const { booking, owner } = await loadFixture(deploy);
      expect(await booking.owner()).to.equal(owner.address);
      expect(await booking.capacity()).to.equal(C);
      expect(await booking.unitPrice()).to.equal(P);
      expect(await booking.totalBooked()).to.equal(0);
      expect(await booking.availableSeats()).to.equal(C);
    });

    it("rejects zero capacity", async function () {
      const Factory = await ethers.getContractFactory(NAME);
      await expect(Factory.deploy(0, P)).to.be.revertedWith("Capacity must be positive");
    });

    it("rejects zero price", async function () {
      const Factory = await ethers.getContractFactory(NAME);
      await expect(Factory.deploy(C, 0)).to.be.revertedWith("Price must be positive");
    });
  });

  describe("T2 grant succeeds", function () {
    it("adds credits to student A and emits CreditsGranted", async function () {
      const { booking, owner, studentA } = await loadFixture(deploy);
      await expect(booking.connect(owner).grantCredits(studentA.address, 6))
        .to.emit(booking, "CreditsGranted")
        .withArgs(studentA.address, 6);
      expect(await booking.credits(studentA.address)).to.equal(6);
    });
  });

  describe("T3 grant rejects", function () {
    it("rejects a grant from a non-owner", async function () {
      const { booking, studentA, studentB } = await loadFixture(deploy);
      await expect(booking.connect(studentB).grantCredits(studentA.address, 6))
        .to.be.revertedWithCustomError(booking, "OwnableUnauthorizedAccount")
        .withArgs(studentB.address);
      expect(await booking.credits(studentA.address)).to.equal(0);
    });

    it("rejects a grant to the zero address", async function () {
      const { booking, owner } = await loadFixture(deploy);
      await expect(booking.connect(owner).grantCredits(ethers.ZeroAddress, 6))
        .to.be.revertedWith("Student is zero address");
      expect(await booking.credits(ethers.ZeroAddress)).to.equal(0);
    });

    it("rejects a zero amount", async function () {
      const { booking, owner, studentA } = await loadFixture(deploy);
      await expect(booking.connect(owner).grantCredits(studentA.address, 0))
        .to.be.revertedWith("Amount must be positive");
      expect(await booking.credits(studentA.address)).to.equal(0);
    });
  });

  describe("T4 first booking", function () {
    it("books two seats for A and updates all state", async function () {
      const { booking, owner, studentA } = await loadFixture(deploy);
      await booking.connect(owner).grantCredits(studentA.address, 6);
      await expect(booking.connect(studentA).book(2))
        .to.emit(booking, "SeatsBooked")
        .withArgs(studentA.address, 2, 4);
      expect(await booking.credits(studentA.address)).to.equal(2);
      expect(await booking.seats(studentA.address)).to.equal(2);
      expect(await booking.totalBooked()).to.equal(2);
      expect(await booking.availableSeats()).to.equal(C - 2);
    });
  });

  describe("T5 repeat booking", function () {
    it("accumulates A's booking and leaves B untouched", async function () {
      const { booking, owner, studentA, studentB } = await loadFixture(deploy);
      await booking.connect(owner).grantCredits(studentA.address, 6);
      await booking.connect(studentA).book(2);
      await expect(booking.connect(studentA).book(1))
        .to.emit(booking, "SeatsBooked")
        .withArgs(studentA.address, 1, 2);
      expect(await booking.seats(studentA.address)).to.equal(3);
      expect(await booking.credits(studentA.address)).to.equal(0);
      expect(await booking.totalBooked()).to.equal(3);
      expect(await booking.credits(studentB.address)).to.equal(0);
      expect(await booking.seats(studentB.address)).to.equal(0);
      const sum = (await booking.seats(studentA.address)) + (await booking.seats(studentB.address));
      expect(sum).to.equal(await booking.totalBooked());
    });
  });

  describe("T6 zero booking", function () {
    it("rejects book(0) and keeps state", async function () {
      const { booking, owner, studentA } = await loadFixture(deploy);
      await booking.connect(owner).grantCredits(studentA.address, 6);
      await expectRevertKeepsState(
        booking, studentA, () => booking.connect(studentA).book(0), "Quantity must be positive"
      );
    });
  });

  describe("T7 credit limit", function () {
    it("rejects a booking when credits are too low and capacity is enough", async function () {
      const { booking, owner, studentA } = await loadFixture(deploy);
      await booking.connect(owner).grantCredits(studentA.address, 2);
      expect(await booking.availableSeats()).to.be.gte(2);
      await expectRevertKeepsState(
        booking, studentA, () => booking.connect(studentA).book(2), "Not enough credits"
      );
    });
  });

  describe("T8 capacity limit", function () {
    it("rejects a booking above remaining capacity when credits are enough", async function () {
      const { booking, owner, studentA } = await loadFixture(deploy);
      await booking.connect(owner).grantCredits(studentA.address, 100);
      await expectRevertKeepsState(
        booking, studentA, () => booking.connect(studentA).book(C + 1), "Not enough seats"
      );
    });
  });

  describe("T9 partial cancellation", function () {
    it("refunds one seat out of three and updates all state", async function () {
      const { booking, owner, studentA } = await loadFixture(deploy);
      await booking.connect(owner).grantCredits(studentA.address, 6);
      await booking.connect(studentA).book(3);
      await expect(booking.connect(studentA).cancel(1))
        .to.emit(booking, "SeatsCancelled")
        .withArgs(studentA.address, 1, 2);
      expect(await booking.credits(studentA.address)).to.equal(2);
      expect(await booking.seats(studentA.address)).to.equal(2);
      expect(await booking.totalBooked()).to.equal(2);
      expect(await booking.availableSeats()).to.equal(C - 2);
    });
  });

  describe("T10 cancel rejects", function () {
    it("rejects cancel(0)", async function () {
      const { booking, owner, studentA } = await loadFixture(deploy);
      await booking.connect(owner).grantCredits(studentA.address, 6);
      await booking.connect(studentA).book(2);
      await expectRevertKeepsState(
        booking, studentA, () => booking.connect(studentA).cancel(0), "Quantity must be positive"
      );
    });

    it("rejects cancelling more seats than were booked", async function () {
      const { booking, owner, studentA } = await loadFixture(deploy);
      await booking.connect(owner).grantCredits(studentA.address, 6);
      await booking.connect(studentA).book(2);
      await expectRevertKeepsState(
        booking, studentA, () => booking.connect(studentA).cancel(3), "Not enough booked seats"
      );
    });

    it("rejects cancellation by an account with no booking", async function () {
      const { booking, owner, studentA, studentB } = await loadFixture(deploy);
      await booking.connect(owner).grantCredits(studentA.address, 6);
      await booking.connect(studentA).book(2);
      await expectRevertKeepsState(
        booking, studentB, () => booking.connect(studentB).cancel(1), "Not enough booked seats"
      );
      expect(await booking.seats(studentA.address)).to.equal(2);
    });
  });
});
