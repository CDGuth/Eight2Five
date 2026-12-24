import { FIELD_PRESET_IDS } from "@eight2five/drill-schema";
import type { SQLiteDatabase } from "expo-sqlite";
import {
  MOBILE_DB_NAME,
  MOBILE_SCHEMA_VERSION,
  prepareMobileDatabase,
} from "../mobileDatabase";

describe("mobile app SQLite schema preparation", () => {
  test("creates the current schema", async () => {
    const executed: string[] = [];
    const database = fakeDatabase(0, executed);

    await prepareMobileDatabase(database);

    const sql = executed.join("\n");
    expect(MOBILE_DB_NAME).toBe("eight2five-mobile.db");
    expect(MOBILE_SCHEMA_VERSION).toBe(12);
    expect(sql).toContain("PRAGMA journal_mode = WAL");
    expect(sql).toContain("PRAGMA foreign_keys = OFF");
    expect(sql).toContain("DROP TABLE IF EXISTS app_settings");
    expect(sql).toContain("DROP TABLE IF EXISTS drill_pages");
    expect(sql).toContain("CREATE TABLE drills");
    expect(sql).toContain("CREATE TABLE drill_sets");
    expect(sql).toContain("field_preset TEXT NOT NULL DEFAULT 'football-nfhs'");
    for (const fieldPreset of FIELD_PRESET_IDS) {
      expect(sql).toContain(`'${fieldPreset}'`);
    }
    expect(sql).toContain("set_number INTEGER NOT NULL");
    expect(sql).toContain("x_steps REAL NOT NULL");
    expect(sql).not.toContain("x_meters REAL");
    expect(sql).toContain("metadata_title TEXT NOT NULL");
    expect(sql).toContain("source_document_json TEXT");
    expect(sql).toContain("selected_performer_entity_id INTEGER");
    expect(sql).toContain("source_set_id INTEGER");
    expect(sql).not.toContain("y_meters REAL");
    expect(sql).toContain("CREATE TABLE app_settings");
    expect(sql).toContain("appearance_mode TEXT NOT NULL DEFAULT 'system'");
    expect(sql).toContain("drill_terminology IN ('sets', 'pages')");
    expect(sql).toContain(
      "field_perspective TEXT NOT NULL DEFAULT 'performer'",
    );
    expect(sql).toContain("default_field_preset TEXT NOT NULL");
    expect(sql).toContain("show_perimeter_step_grid INTEGER NOT NULL");
    expect(sql).toContain("show_five_yard_numbers INTEGER NOT NULL DEFAULT 0");
    expect(sql).toContain(
      "show_sticky_yard_numbers INTEGER NOT NULL DEFAULT 1",
    );
    expect(sql).toContain(
      "perimeter_grid_yard_line_count INTEGER NOT NULL DEFAULT 2",
    );
    expect(sql).toContain("count_display_mode TEXT NOT NULL DEFAULT 'counts'");
    expect(sql).toContain(
      "coordinate_rounding_steps REAL NOT NULL DEFAULT 0.25",
    );
    expect(sql).toContain("coordinate_rounding_steps IN (0.125, 0.25, 0.5, 1)");
    expect(sql).toContain(
      "previous_transition_set_count INTEGER NOT NULL DEFAULT 1",
    );
    expect(sql).toContain(
      "next_transition_set_count INTEGER NOT NULL DEFAULT 1",
    );
    expect(sql).toContain("previous_transition_set_count <= 5");
    expect(sql).toContain("next_transition_set_count <= 5");
    expect(sql).toContain(
      "distance_green_threshold_steps REAL NOT NULL DEFAULT 0.5",
    );
    expect(sql).toContain(
      "distance_yellow_threshold_steps REAL NOT NULL DEFAULT 1",
    );
    expect(sql).toContain(
      "motion_interpolation_enabled INTEGER NOT NULL DEFAULT 1",
    );
    expect(sql).toContain(
      "mock_live_position_enabled INTEGER NOT NULL DEFAULT 0",
    );
    expect(sql).toContain("mock_live_position_x_steps REAL NOT NULL DEFAULT 0");
    expect(sql).toContain("mock_live_position_y_steps REAL NOT NULL DEFAULT 0");
    expect(
      sql.indexOf("motion_interpolation_enabled INTEGER NOT NULL"),
    ).toBeLessThan(
      sql.indexOf(
        "distance_green_threshold_steps <= distance_yellow_threshold_steps",
      ),
    );
    expect(sql).toContain("REFERENCES drills(id) ON DELETE CASCADE");
    expect(sql).toContain("REFERENCES drill_sets(id) ON DELETE SET NULL");
    expect(sql).toContain(`PRAGMA user_version = ${MOBILE_SCHEMA_VERSION}`);
    expect(database.withTransactionAsync).toHaveBeenCalledTimes(1);
  });

  test("migrates version 9 through the current schema without deleting user data", async () => {
    const executed: string[] = [];
    const database = fakeDatabase(9, executed);

    await prepareMobileDatabase(database);

    const sql = executed.join("\n");
    expect(sql).toContain("ALTER TABLE app_settings");
    expect(sql).toContain("ADD COLUMN perimeter_grid_yard_line_count");
    expect(sql).toContain("ADD COLUMN show_five_yard_numbers");
    expect(sql).toContain("ADD COLUMN show_sticky_yard_numbers");
    expect(sql).toContain("PRAGMA user_version = 10");
    expect(sql).toContain("PRAGMA user_version = 11");
    expect(sql).not.toContain("DROP TABLE");
    expect(database.withTransactionAsync).toHaveBeenCalledTimes(3);
  });

  test("migrates version 10 field-display settings in place", async () => {
    const executed: string[] = [];
    const database = fakeDatabase(10, executed);

    await prepareMobileDatabase(database);

    const sql = executed.join("\n");
    expect(sql).toContain("ADD COLUMN show_five_yard_numbers");
    expect(sql).toContain("ADD COLUMN show_sticky_yard_numbers");
    expect(sql).toContain("PRAGMA user_version = 11");
    expect(sql).not.toContain("DROP TABLE");
    expect(database.withTransactionAsync).toHaveBeenCalledTimes(2);
  });

  test("migrates version 11 with the direction grid off and preserves drills", async () => {
    const executed: string[] = [];
    await prepareMobileDatabase(fakeDatabase(11, executed));
    const sql = executed.join("\n");
    expect(sql).toContain(
      "ADD COLUMN show_direction_grid INTEGER NOT NULL DEFAULT 0",
    );
    expect(sql).toContain("PRAGMA user_version = 12");
    expect(sql).not.toContain("DROP TABLE");
  });
  test("rebuilds pre-migration development layouts", async () => {
    const executed: string[] = [];
    const database = fakeDatabase(8, executed);

    await prepareMobileDatabase(database);

    const sql = executed.join("\n");
    expect(sql).toContain("DROP TABLE IF EXISTS app_settings");
    expect(sql).toContain("DROP TABLE IF EXISTS drill_sets");
    expect(sql).toContain("DROP TABLE IF EXISTS drills");
    expect(sql).toContain("CREATE TABLE app_settings");
    expect(database.withTransactionAsync).toHaveBeenCalledTimes(1);
  });

  test("keeps a current schema without rebuilding it", async () => {
    const executed: string[] = [];
    const database = fakeDatabase(MOBILE_SCHEMA_VERSION, executed);

    await prepareMobileDatabase(database);

    const sql = executed.join("\n");
    expect(sql).toContain("PRAGMA journal_mode = WAL");
    expect(sql).toContain("PRAGMA foreign_keys = ON");
    expect(sql).not.toContain("DROP TABLE");
    expect(sql).not.toContain("CREATE TABLE");
    expect(database.withTransactionAsync).not.toHaveBeenCalled();
  });

  test("rejects a database newer than the package schema", async () => {
    const executed: string[] = [];
    const database = fakeDatabase(MOBILE_SCHEMA_VERSION + 1, executed);

    await expect(prepareMobileDatabase(database)).rejects.toThrow(
      `Unsupported mobile database version ${MOBILE_SCHEMA_VERSION + 1}`,
    );
    expect(database.withTransactionAsync).not.toHaveBeenCalled();
    expect(executed.join("\n")).not.toContain("DROP TABLE");
  });
});

function fakeDatabase(version: number, executed: string[]) {
  return {
    execAsync: jest.fn(async (sql: string) => {
      executed.push(sql);
    }),
    getFirstAsync: jest.fn(async () => ({ user_version: version })),
    runAsync: jest.fn(async () => ({ lastInsertRowId: 1, changes: 1 })),
    withTransactionAsync: jest.fn(
      async (task: () => Promise<void>) => await task(),
    ),
  } as unknown as SQLiteDatabase & {
    runAsync: jest.Mock;
    withTransactionAsync: jest.Mock;
  };
}
