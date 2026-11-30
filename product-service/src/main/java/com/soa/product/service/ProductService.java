package com.soa.product.service;

import com.soa.product.dto.ProductRequestDTO;
import com.soa.product.dto.ProductResponseDTO;
import com.soa.product.exception.InsufficientStockException;
import com.soa.product.exception.ProductNotFoundException;
import com.soa.product.model.Product;
import com.soa.product.repository.ProductRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

import static com.soa.product.config.RedisConfig.PRODUCTS_CACHE;
import static com.soa.product.config.RedisConfig.PRODUCTS_LIST_CACHE;

@Service
public class ProductService {

    private final ProductRepository productRepository;

    public ProductService(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    // ── READ ──

    /**
     * Cache dédié à la liste (séparé du cache unitaire) ; retourne une {@link ArrayList}
     * sérialisable — ne jamais utiliser {@code .toList()} sur une méthode cachée.
     */
    @Cacheable(value = PRODUCTS_LIST_CACHE, key = "'all'")
    public List<ProductResponseDTO> getAllProducts() {
        return productRepository.findAll().stream()
                .map(this::toResponseDTO)
                .collect(Collectors.toCollection(ArrayList::new));
    }

    @Cacheable(value = PRODUCTS_CACHE, key = "#id")
    public ProductResponseDTO getProductById(Long id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ProductNotFoundException(id));
        return toResponseDTO(product);
    }

    public List<ProductResponseDTO> getProductsByCategory(String category) {
        return productRepository.findByCategory(category).stream()
                .map(this::toResponseDTO)
                .collect(Collectors.toCollection(ArrayList::new));
    }

    public List<ProductResponseDTO> getProductsBySeller(String sellerId) {
        return productRepository.findBySellerId(sellerId).stream()
                .map(this::toResponseDTO)
                .collect(Collectors.toCollection(ArrayList::new));
    }

    public List<ProductResponseDTO> getAvailableProducts() {
        return productRepository.findAll().stream()
                .filter(product -> product.getStock() != null && product.getStock() > 0)
                .map(this::toResponseDTO)
                .collect(Collectors.toCollection(ArrayList::new));
    }

    // ── CREATE ──

    @Transactional
    @CacheEvict(value = {PRODUCTS_CACHE, PRODUCTS_LIST_CACHE}, allEntries = true)
    public ProductResponseDTO createProduct(ProductRequestDTO request) {
        Product product = new Product(
                request.getName(),
                request.getPrice(),
                request.getStock(),
                request.getSellerId(),
                request.getCategory()
        );
        Product saved = productRepository.save(product);
        return toResponseDTO(saved);
    }

    // ── UPDATE ──

    @Transactional
    @CacheEvict(value = {PRODUCTS_CACHE, PRODUCTS_LIST_CACHE}, allEntries = true)
    public ProductResponseDTO updateProduct(Long id, ProductRequestDTO request) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ProductNotFoundException(id));

        product.setName(request.getName());
        product.setPrice(request.getPrice());
        product.setStock(request.getStock());
        product.setSellerId(request.getSellerId());
        product.setCategory(request.getCategory());

        Product updated = productRepository.save(product);
        return toResponseDTO(updated);
    }

    // ── DELETE ──

    @Transactional
    @CacheEvict(value = {PRODUCTS_CACHE, PRODUCTS_LIST_CACHE}, allEntries = true)
    public void deleteProduct(Long id) {
        if (!productRepository.existsById(id)) {
            throw new ProductNotFoundException(id);
        }
        productRepository.deleteById(id);
    }

    // ── STOCK (gRPC interne) ──

    @Transactional
    @CacheEvict(value = {PRODUCTS_CACHE, PRODUCTS_LIST_CACHE}, allEntries = true)
    public ProductResponseDTO reserveStock(Long id, int quantity) {
        if (quantity <= 0) {
            throw new IllegalArgumentException("La quantité à réserver doit être strictement positive");
        }
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ProductNotFoundException(id));

        if (product.getStock() < quantity) {
            throw new InsufficientStockException(id, quantity, product.getStock());
        }

        product.setStock(product.getStock() - quantity);
        Product updated = productRepository.save(product);
        return toResponseDTO(updated);
    }

    @Transactional
    @CacheEvict(value = {PRODUCTS_CACHE, PRODUCTS_LIST_CACHE}, allEntries = true)
    public ProductResponseDTO releaseStock(Long id, int quantity) {
        if (quantity <= 0) {
            throw new IllegalArgumentException("La quantité à libérer doit être strictement positive");
        }
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ProductNotFoundException(id));

        product.setStock(product.getStock() + quantity);
        Product updated = productRepository.save(product);
        return toResponseDTO(updated);
    }

    // ── Mapper ──

    private ProductResponseDTO toResponseDTO(Product product) {
        return new ProductResponseDTO(
                product.getId(),
                product.getName(),
                product.getPrice(),
                product.getStock(),
                product.getSellerId(),
                product.getCategory()
        );
    }
}
