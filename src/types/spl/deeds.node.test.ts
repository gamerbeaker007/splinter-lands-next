import { expectTypeOf, it } from "vitest";
import type { DeedRecord, SplDeed, SplWorksiteDetail } from "@/types/spl/deeds";

it("types SPL timestamps separately from database timestamps", () => {
  expectTypeOf<SplDeed["created_date"]>().toEqualTypeOf<string | null>();
  expectTypeOf<SplWorksiteDetail["projected_end"]>().toEqualTypeOf<
    string | null
  >();
  expectTypeOf<DeedRecord["created_date"]>().toEqualTypeOf<
    Date | string | null
  >();
  expectTypeOf<SplDeed["player"]>().toEqualTypeOf<string>();
});
