package victor.training.petclinic.repository;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.lang.Nullable;
import victor.training.petclinic.domain.Vet;

import java.util.List;
import java.util.Optional;

public interface VetRepository extends Repository<Vet, Integer> {
    @Query("SELECT DISTINCT v FROM Vet v LEFT JOIN FETCH v.specialties")
    List<Vet> findAll();

    @Query("SELECT v FROM Vet v LEFT JOIN FETCH v.specialties WHERE v.id = :id")
    Optional<Vet> findById(int id);

    /** null for no vet; an unknown id throws NoSuchElementException, answered as 404. */
    default @Nullable Vet findNullable(@Nullable Integer vetId) {
        return vetId == null ? null : findById(vetId).orElseThrow();
    }

    void save(Vet vet);

    void delete(Vet vet);

}
