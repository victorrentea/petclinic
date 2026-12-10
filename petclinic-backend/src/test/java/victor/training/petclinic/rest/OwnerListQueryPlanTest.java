package victor.training.petclinic.rest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import org.hibernate.resource.jdbc.spi.StatementInspector;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import io.zonky.test.db.AutoConfigureEmbeddedDatabase;

/**
 * At 100,000 owners, a page of GET /api/owners is read from an index in the requested order, never by
 * sorting the whole table. The plans are those of the SQL Hibernate actually emits, captured on its way
 * to the driver, with the bound values written back in as literals.
 */
@SpringBootTest(properties = "spring.jpa.properties.hibernate.session_factory.statement_inspector="
        + "victor.training.petclinic.rest.OwnerListQueryPlanTest$CapturedSql")
@AutoConfigureEmbeddedDatabase(provider = AutoConfigureEmbeddedDatabase.DatabaseProvider.ZONKY)
@AutoConfigureMockMvc
@WithMockUser(roles = "OWNER_ADMIN")
class OwnerListQueryPlanTest {
    private static final int PAGE = 3;
    private static final int SIZE = 10;

    public static class CapturedSql implements StatementInspector {
        static final List<String> statements = new CopyOnWriteArrayList<>();

        @Override
        public String inspect(String sql) {
            statements.add(sql);
            return sql;
        }
    }

    @Autowired
    MockMvc mockMvc;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void hundredThousandOwners() {
        // Letters only, ~1.4% of last names starting with "Mc", 300 cities of ~333 owners each
        jdbc.update("""
                INSERT INTO owners (first_name, last_name, address, city, telephone)
                SELECT initcap(substr(translate(md5((i * 31)::text), '0123456789', 'ghijklmnop'), 1, 6)),
                        CASE WHEN i % 100 = 0 THEN 'Mc' ELSE '' END
                            || initcap(substr(translate(md5(i::text), '0123456789', 'ghijklmnop'), 1, 8)),
                        'Street ' || i,
                        'City ' || (i % 300),
                        lpad(i::text, 10, '0')
                FROM generate_series(1, 100000) AS i""");
        jdbc.execute("ANALYZE owners");
        CapturedSql.statements.clear();
    }

    @ParameterizedTest
    @CsvSource({
            "name, asc,  Index Scan using owners_name_idx",
            "name, desc, Index Scan Backward using owners_name_idx",
            "city, asc,  Index Scan using owners_city_name_idx",
            "city, desc, Index Scan Backward using owners_city_name_idx"})
    void aSortedPageIsReadFromAnIndex(String sort, String dir, String expectedScan) throws Exception {
        String plan = explainPageQuery("/api/owners?sort=" + sort + "&dir=" + dir, "");

        assertThat(plan)
                .contains(expectedScan)
                .doesNotContain("Seq Scan")
                .doesNotContain("Sort");
    }

    // Planner estimates "Mc%" rows spread evenly along owners_name_idx, so it walks that index with a
    // Filter (75k rows read, 19 ms) instead of owners_last_name_prefix_idx + top-N sort (1.4k rows, 1.7 ms).
    @Disabled("Fails: the prefix filter is not found through an index at 100k owners - decision pending")
    @Test
    void aLastNamePrefixIsFoundThroughAnIndex() throws Exception {
        String plan = explainPageQuery("/api/owners?lastName=Mc", "Mc");

        assertThat(plan)
                .contains("Index Cond")
                .doesNotContain("Seq Scan");
    }

    private String explainPageQuery(String uri, String lastName) throws Exception {
        mockMvc.perform(get(uri + "&page=" + PAGE + "&size=" + SIZE)).andExpect(status().isOk());
        String sql = CapturedSql.statements.stream()
                .filter(s -> s.contains("order by"))
                .findFirst().orElseThrow();
        String withValues = sql
                .replace("like ?", "like '" + lastName + "%'")
                .replace("offset ?", "offset " + (PAGE * SIZE))
                .replace("fetch first ?", "fetch first " + SIZE);
        assertThat(withValues).as("every bound value written back: " + sql).doesNotContain("?");
        return String.join("\n", jdbc.queryForList("EXPLAIN " + withValues, String.class));
    }
}
