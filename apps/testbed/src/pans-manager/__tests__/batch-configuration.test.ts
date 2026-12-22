import { buildBatchConfiguration } from "../screens/batch-configure-screen";
jest.mock("expo-pans-ble-api", () => ({}));
jest.mock("expo-router", () => ({}));
const device = {
  id: "a",
  transportDeviceId: "tag",
  createdAt: 1,
  updatedAt: 2,
};
const keep = {
  roleAction: "keep" as const,
  uwbMode: "keep",
  led: "keep",
  initiatorId: "keep",
};
test("LED changes never replace unknown or existing anchor settings", () => {
  const plan = { ...keep, led: "off" };
  expect(buildBatchConfiguration(device, plan)).toEqual({ ledEnabled: false });
  expect(buildBatchConfiguration({ ...device, role: "anchor" }, plan)).toEqual({
    ledEnabled: false,
  });
  expect(buildBatchConfiguration(device, keep)).toEqual({});
});
test("only explicit initiator changes apply to anchors", () => {
  const plan = { ...keep, initiatorId: "none" };
  expect(buildBatchConfiguration({ ...device, role: "anchor" }, plan)).toEqual({
    initiatorEnabled: false,
  });
  expect(buildBatchConfiguration({ ...device, role: "tag" }, plan)).toEqual({});
});
