# Workshop Booking (Blockchain Practices 2026-27, Assignment 2)

Student: Kerimkhan Bektore, group CS-2429.
Parameters: n = 37, C = 11 seats, P = 2 credits per seat.

## Versions

- Node.js v26.15.1, npm 11.21.3, Git 2.50.1
- Hardhat 2.30.0, @nomicfoundation/hardhat-toolbox 6.0.0
- OpenZeppelin Contracts 5.6.1
- Solidity 0.8.28 (optimizer on, 200 runs, EVM cancun)

## Setup

    npm install
    npx hardhat compile

## Run

Tests of the baseline contract (16 tests, T1 to T10):

    npx hardhat test

Tests of the immutable variant:

    CONTRACT=WorkshopBookingImmutable npx hardhat test

Coverage:

    npx hardhat coverage

Deployment and trace on the local Hardhat network (writes evidence/deployment-trace-*.json):

    npx hardhat run scripts/deploy.js

Gas comparison of the two versions (writes evidence/gas-comparison.json):

    npx hardhat run scripts/gas.js

## Layout

- contracts/: BookingMath.sol, WorkshopBooking.sol (baseline), WorkshopBookingImmutable.sol
- test/WorkshopBooking.js: tests T1 to T10
- scripts/: deploy.js, gas.js
- evidence/: test, coverage, deployment and gas outputs
- docs/design.md: design notes and prediction written before the code
- report.pdf, history.txt, history.bundle
