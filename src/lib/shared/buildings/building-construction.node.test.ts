import {
  buildSpeedUpConstructionOp,
  buildUpdateWorksiteOp,
} from "@/lib/shared/operations/opBuilders";
import { expect, it } from "vitest";

it("builds the posting-key update_worksite operation to speed up construction", () => {
  const [, payload] = buildSpeedUpConstructionOp(
    "beaker007",
    "PR-PNW-4",
    "I-112-ec696e682d8e13",
    3215,
    1
  );
  const operation = payload as {
    id: string;
    required_auths: string[];
    required_posting_auths: string[];
    json: string;
  };

  expect(operation.id).toBe("sm_land_operation");
  expect(operation.required_auths).toEqual([]);
  expect(operation.required_posting_auths).toEqual(["beaker007"]);
  expect(JSON.parse(operation.json)).toMatchObject({
    op: "update_worksite",
    region_uid: "PR-PNW-4",
    deed_uids: ["I-112-ec696e682d8e13"],
    time_crystals: 1,
    project_id: 3215,
  });
});

it("builds the posting-key update_worksite operation to activate construction", () => {
  const [, payload] = buildUpdateWorksiteOp(
    "beaker007",
    "PR-PNW-4",
    "I-112-ec696e682d8e13",
    3215
  );
  const operation = payload as {
    required_auths: string[];
    required_posting_auths: string[];
    json: string;
  };

  expect(operation.required_auths).toEqual([]);
  expect(operation.required_posting_auths).toEqual(["beaker007"]);
  expect(JSON.parse(operation.json)).toMatchObject({
    op: "update_worksite",
    region_uid: "PR-PNW-4",
    deed_uids: ["I-112-ec696e682d8e13"],
    time_crystals: 0,
    project_id: 3215,
    auto_buy_grain: false,
  });
});
