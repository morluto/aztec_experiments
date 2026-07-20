import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const PREDICTED_PORTAL = '0x1111111111111111111111111111111111111111';
const DIRECT_PORTAL = '0x2222222222222222222222222222222222222222';
const CREATE2_PROXY = '0x4e59b44847b379578588920cA78FbF26c0B4956C';
const L2_ADDRESS = '0x1234';
const L2_ADDRESS_BYTES32 = '0x' + BigInt(L2_ADDRESS).toString(16).padStart(64, '0');

class Fr {
  static ZERO = new Fr(0n);

  static fromHexString(value) {
    return new Fr(BigInt(value));
  }

  constructor(value) {
    this.value = BigInt(value);
  }

  isZero() {
    return this.value === 0n;
  }

  toBigInt() {
    return this.value;
  }

  toString() {
    return this.value.toString();
  }
}

class Address {
  constructor(value) {
    this.value = value;
  }

  equals(other) {
    return this.value === other.value;
  }

  toField() {
    return Fr.fromHexString(this.value);
  }

  toString() {
    return this.value;
  }
}

async function runDeployment({ create2ProxyPresent }) {
  const state = {
    directDeploys: 0,
    create2Deploys: 0,
    linkedPortal: null,
    verifiedPortal: null,
  };

  const l2Address = new Address(L2_ADDRESS);
  const accountAddress = new Address('0x4321');
  const contractInstance = {
    address: l2Address,
    currentContractClassId: new Fr(7n),
  };

  const node = {
    async getNodeInfo() {
      return { chainId: 31337, rollupVersion: 1 };
    },
    async getL1ContractAddresses() {
      return { rollupAddress: new Address('0x9999999999999999999999999999999999999999') };
    },
    async getBlockNumber() {
      return 1;
    },
    async getPublicStorageAt(_block, contract, slot) {
      if (contract === aztec.FeeJuiceAddress) return new Fr(1n);
      if (slot.toBigInt() === 2n) return new Fr(0n);
      if (slot.toBigInt() === 1n && state.linkedPortal) return Fr.fromHexString(state.linkedPortal);
      return new Fr(0n);
    },
    async getContract() {
      return contractInstance;
    },
  };

  const pxe = {
    async registerAccount() {},
    async registerContractClass() {},
    async registerContract() {},
    async sync() {},
  };

  class BaseWallet {
    constructor(pxeClient, nodeClient) {
      this.pxe = pxeClient;
      this.node = nodeClient;
    }

    async registerContract() {}
  }

  class AccountContract {
    async getContractArtifact() {
      return { functions: [] };
    }

    async getImmutablesHash() {
      return new Fr(0n);
    }

    async getSigningPublicKey() {
      return { x: new Fr(1n), y: new Fr(2n) };
    }
  }

  const deployMethod = {
    async getAddress() {
      return l2Address;
    },
    async getInstance() {
      return contractInstance;
    },
  };

  const aztec = {
    AccountManager: {
      async create() {
        return { address: accountAddress };
      },
    },
    AztecAddress: {
      fromFieldUnsafe(field) {
        return new Address('0x' + field.toBigInt().toString(16));
      },
      zero() {
        return new Address('0x0');
      },
    },
    BaseWallet,
    Contract: {
      at() {
        return {
          methods: {
            update_portal(portal) {
              return {
                async send() {
                  state.linkedPortal = '0x' + portal.toBigInt().toString(16).padStart(40, '0');
                  return { receipt: { blockNumber: 2 } };
                },
              };
            },
          },
        };
      },
      deploy() {
        return deployMethod;
      },
    },
    FeeJuiceAddress: {},
    Fr,
    SchnorrInitializerlessAccountContract: AccountContract,
    SchnorrInitializerlessAccountContractArtifact: {},
    async computePartialAddress() {
      return new Fr(3n);
    },
    async createPXE() {
      return pxe;
    },
    createAztecNodeClient() {
      return node;
    },
    async deriveKeys() {
      return { publicKeys: {} };
    },
    deriveSigningKey() {
      return new Fr(4n);
    },
    async deriveStorageSlotInMap() {
      return new Fr(5n);
    },
    async getContractInstanceFromInstantiationParams() {
      return { address: accountAddress };
    },
    loadContractArtifact(artifact) {
      return artifact;
    },
  };

  const provider = {
    async getCode(address) {
      if (address.toLowerCase() === PREDICTED_PORTAL.toLowerCase()) return '0x';
      if (address.toLowerCase() === CREATE2_PROXY.toLowerCase()) {
        return create2ProxyPresent ? '0x01' : '0x';
      }
      return '0x01';
    },
  };

  const signer = {
    provider,
    async sendTransaction() {
      state.create2Deploys += 1;
      return {
        hash: '0xcreate2',
        async wait() {
          return { blockNumber: 3 };
        },
      };
    },
  };

  class ContractFactory {
    async deploy() {
      state.directDeploys += 1;
      return {
        deploymentTransaction() {
          return { hash: '0xdirect' };
        },
        async getAddress() {
          return DIRECT_PORTAL;
        },
        async waitForDeployment() {},
      };
    }
  }

  class Contract {
    constructor(address) {
      state.verifiedPortal = address;
    }

    async L2_CONTRACT() {
      return L2_ADDRESS_BYTES32;
    }

    async MIN_DEPOSIT() {
      return 1n;
    }
  }

  const ethers = {
    Contract,
    ContractFactory,
    Interface: class {
      encodeDeploy() {
        return '0x00';
      }
    },
    concat() {
      return '0x00';
    },
    formatEther(value) {
      return String(value);
    },
    getBytes(value) {
      return value;
    },
    getCreate2Address() {
      return PREDICTED_PORTAL;
    },
    keccak256() {
      return '0x00';
    },
    parseEther() {
      return 1n;
    },
  };

  const context = {
    console,
    packStringToFields() {
      return { fields: [], len: 0 };
    },
    setTimeout,
  };
  context.globalThis = context;
  vm.runInNewContext(
    fs.readFileSync(new URL('./engine.js', import.meta.url), 'utf8'),
    context,
    { filename: 'engine.js' },
  );

  const result = await context.runDeploy(
    {
      artifact: {},
      aztec,
      async createStore() {
        return {};
      },
      ethers,
      async getBrowserSigner() {
        return signer;
      },
      async initCRS() {},
      log() {},
      async pause() {
        throw new Error('unexpected pause');
      },
      portalBytecode: '0x00',
    },
    {
      aztecNodeUrl: 'http://aztec.invalid',
      aztecWallet: { secretKey: '0x01', salt: 0 },
      contractSalt: 1,
      ethRpcUrl: 'http://eth.invalid',
    },
  );

  return { result, state };
}

test('uses the predicted portal address when the CREATE2 proxy is present', async () => {
  const { result, state } = await runDeployment({ create2ProxyPresent: true });

  assert.equal(state.create2Deploys, 1);
  assert.equal(state.directDeploys, 0);
  assert.equal(state.verifiedPortal, PREDICTED_PORTAL);
  assert.equal(state.linkedPortal, PREDICTED_PORTAL);
  assert.equal(result.portalAddr, PREDICTED_PORTAL);
});

test('uses the actual portal address after falling back to direct deployment', async () => {
  const { result, state } = await runDeployment({ create2ProxyPresent: false });

  assert.equal(state.create2Deploys, 0);
  assert.equal(state.directDeploys, 1);
  assert.equal(state.verifiedPortal, DIRECT_PORTAL);
  assert.equal(state.linkedPortal, DIRECT_PORTAL);
  assert.equal(result.portalAddr, DIRECT_PORTAL);
});
