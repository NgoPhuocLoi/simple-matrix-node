import fs from "fs";
import readline from "readline";
import sdk, {
  ClientEvent,
  Direction,
  EventType,
  MsgType,
  RoomEvent,
  SecretStorage,
  decodeBase64,
  encodeBase64,
} from "matrix-js-sdk";
import { KnownMembership } from "matrix-js-sdk/lib/@types/membership.js";
import { decodeRecoveryKey } from "matrix-js-sdk/lib/crypto-api";
import * as RustSdkCryptoJs from "@matrix-org/matrix-sdk-crypto-wasm";

var myHomeServer = "https://tdev1.klara-epost.tech";
var myUserId = "@nploi-tdev1:tdev1.klara-epost.tech";
var myAccessToken = "YGN881fRoZVueO9d9toPDbLtFibxX8pO";

var matrixClient = sdk.createClient({
  baseUrl: myHomeServer,
  userId: myUserId,
  cryptoCallbacks: {
    getSecretStorageKey,
  },
});

async function getSecretStorageKey(
  keys: {
    keys: Record<string, SecretStorage.SecretStorageKeyDescriptionAesV1>;
  },
  name: string
): Promise<[string, Uint8Array] | null> {
  const keysObject = keys.keys;
  const keyIds: string[] = Object.keys(keysObject);
  const defaultKeyId: string | null | undefined =
    await matrixClient.secretStorage?.getDefaultKeyId();
  console.log({ keyIds, defaultKeyId });
  const rawKey = "key";
  const keyArray: Uint8Array<ArrayBufferLike> = decodeRecoveryKey(rawKey);

  return [keyIds[0]!, keyArray];
}

async function main() {
  const res = await matrixClient.loginRequest({
    password: "test1234",
    identifier: {
      type: "m.id.user",
      user: "nploi-tdev1",
    },
    initial_device_display_name: "app.element.io: Chrome on macOS",
    type: "m.login.password",
  });

  matrixClient.setAccessToken(res.access_token);
  matrixClient.deviceId = res.device_id;

  //   matrixClient.cryptoCallbacks = { getSecretStorageKey };
  const joinedRooms = await matrixClient.getJoinedRooms();
  console.log({ joinedRooms });
  //   await matrixClient.startClient({});
  await matrixClient.initRustCrypto({
    useIndexedDB: false,
  });

  //   const rawKey = "EsU1 MdN5 bRqF 1AAy a27T PH8h dMgy KR8e ZTKn wH34 xcxe Wqef";

  const crypto = matrixClient.getCrypto();
  matrixClient.usingExternalCrypto;
  if (!crypto) {
    throw new Error("Crypto not initialized");
  }
  await crypto.bootstrapSecretStorage({});

  //   const keyArray: Uint8Array<ArrayBufferLike> = decodeRecoveryKey(rawKey);
  const backupversion = await crypto.getKeyBackupInfo();
  console.log({ backupversion });
  if (backupversion && backupversion.version) {
    console.log({ deviceId: matrixClient.deviceId });
    // const backupDecryptionKey = RustSdkCryptoJs.BackupDecryptionKey.fromBase64(
    //   encodeBase64(keyArray)
    // );

    await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
    await crypto.restoreKeyBackup();
  }

  //   const devices = await matrixClient.getDevices();
  //   for (const device of devices.devices) {
  //     console.log({ device });
  //   }

  const e2eeRoomId = "!F51Ewr79to0CVABxm9:tdev1.klara-epost.tech";

  const messages = await matrixClient.createMessagesRequest(
    e2eeRoomId,
    null,
    100,
    Direction.Backward
  );

  //   console.log({ messages });

  const messageList = [];

  const mapper = matrixClient.getEventMapper();

  if (messages.chunk.length > 0) {
    for (const msg of messages.chunk) {
      if (msg.type === EventType.RoomMessageEncrypted) {
        // console.log({ msg });
        messageList.push(msg);
      }
    }
  }

  const events = messageList.map(mapper);

  for (const ev of events) {
    await matrixClient.decryptEventIfNeeded(ev);
    console.log({ ev: ev.getContent() });
  }
}

main();
